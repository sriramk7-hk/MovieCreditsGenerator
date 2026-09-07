/**
 * One-shot reset — deletes built-in Projects, their linked Templates, and their
 * cloned Credits. Use --keep to preserve a caller-supplied set (typically the
 * developer's own hand-published built-ins).
 *
 * Run from server/:
 *   npx tsx src/scripts/reset-builtin-templates.ts --dry-run
 *   npx tsx src/scripts/reset-builtin-templates.ts --dry-run --keep=<id1>,<id2>
 *   npx tsx src/scripts/reset-builtin-templates.ts --confirm --keep=<id1>,<id2>
 *
 * `--keep` accepts either Template ObjectIds OR Project ObjectIds; both the
 * matching Project and its Template + Credit chain are preserved. Shared assets
 * referenced by any kept Project are never deleted.
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { ProjectModel } from '../models/Project.model';
import { TemplateModel } from '../models/Template.model';
import { CreditModel } from '../models/Credit.model';

const DRY_RUN = process.argv.includes('--dry-run');
const CONFIRM = process.argv.includes('--confirm');

// Parse --keep=<comma,separated,ids> from argv.
function parseKeepIds(): Set<string> {
  const arg = process.argv.find((a) => a.startsWith('--keep='));
  if (!arg) return new Set();
  return new Set(
    arg
      .slice('--keep='.length)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

async function main() {
  if (!DRY_RUN && !CONFIRM) {
    console.error('[reset] REFUSING TO RUN — pass --dry-run to preview or --confirm to actually delete.');
    console.error('        Optionally include --keep=<id1>,<id2> with Template or Project ObjectIds to preserve.');
    process.exit(1);
  }

  const uri = process.env.MONGO_URI
    ?? `mongodb://${process.env.MONGO_HOST}:${process.env.MONGO_PORT}/${process.env.MONGO_DB}`;
  if (!uri || uri.startsWith('mongodb://undefined')) {
    throw new Error('MONGO_URI (or MONGO_HOST/MONGO_PORT/MONGO_DB) must be set');
  }

  const keepIds = parseKeepIds();
  console.log(`[reset] mode=${DRY_RUN ? 'DRY RUN' : 'LIVE'}  keep=${keepIds.size} id(s)`);

  await mongoose.connect(uri);

  // Load every built-in Project with template + credit populated so we can
  // report and cascade in one pass.
  const projects = await ProjectModel.find({ isBuiltIn: true })
    .populate('videos.baseTemplateId')
    .populate('creditId');
  const allBuiltInTemplates = await TemplateModel.find({ isBuiltIn: true });

  // Partition Projects into keep vs delete. A Project is kept when its own _id
  // OR its videos[0].baseTemplateId matches the keep set.
  const keptProjects: typeof projects = [];
  const deletedProjects: typeof projects = [];
  for (const p of projects) {
    const pid = String(p._id);
    const firstVideo = (p.videos as any[])?.[0];
    const tmplRaw = firstVideo?.baseTemplateId;
    const tmplId = tmplRaw && typeof tmplRaw === 'object' ? String(tmplRaw._id ?? tmplRaw.id) : (tmplRaw ? String(tmplRaw) : '');
    if (keepIds.has(pid) || (tmplId && keepIds.has(tmplId))) {
      keptProjects.push(p);
    } else {
      deletedProjects.push(p);
    }
  }

  // Templates + Credits referenced by KEPT projects must survive even if they
  // also appear in a DELETED project (shared assets).
  const keptTemplateIds = new Set<string>();
  const keptCreditIds = new Set<string>();
  for (const p of keptProjects) {
    const firstVideo = (p.videos as any[])?.[0];
    const tmplRaw = firstVideo?.baseTemplateId;
    const tmplId = tmplRaw && typeof tmplRaw === 'object' ? String(tmplRaw._id ?? tmplRaw.id) : (tmplRaw ? String(tmplRaw) : '');
    if (tmplId) keptTemplateIds.add(tmplId);
    const credRaw = (p as any).creditId;
    const credId = credRaw && typeof credRaw === 'object' ? String(credRaw._id ?? credRaw.id) : (credRaw ? String(credRaw) : '');
    if (credId) keptCreditIds.add(credId);
  }

  // Templates targeted for deletion = templates referenced by deleted projects
  // MINUS any that a kept project also references.
  const templatesToDelete = new Set<string>();
  const creditsToDelete = new Set<string>();
  for (const p of deletedProjects) {
    const firstVideo = (p.videos as any[])?.[0];
    const tmplRaw = firstVideo?.baseTemplateId;
    const tmplId = tmplRaw && typeof tmplRaw === 'object' ? String(tmplRaw._id ?? tmplRaw.id) : (tmplRaw ? String(tmplRaw) : '');
    if (tmplId && !keptTemplateIds.has(tmplId)) templatesToDelete.add(tmplId);
    const credRaw = (p as any).creditId;
    const credId = credRaw && typeof credRaw === 'object' ? String(credRaw._id ?? credRaw.id) : (credRaw ? String(credRaw) : '');
    if (credId && !keptCreditIds.has(credId)) creditsToDelete.add(credId);
  }

  // Orphan built-in Templates (no linked Project at all) — always delete unless
  // the keep set explicitly names them.
  const referencedTemplateIds = new Set<string>();
  for (const p of projects) {
    const firstVideo = (p.videos as any[])?.[0];
    const tmplRaw = firstVideo?.baseTemplateId;
    const tmplId = tmplRaw && typeof tmplRaw === 'object' ? String(tmplRaw._id ?? tmplRaw.id) : (tmplRaw ? String(tmplRaw) : '');
    if (tmplId) referencedTemplateIds.add(tmplId);
  }
  const orphanTemplates = allBuiltInTemplates.filter((t) => {
    const tid = String(t._id);
    return !referencedTemplateIds.has(tid) && !keepIds.has(tid);
  });
  for (const t of orphanTemplates) templatesToDelete.add(String(t._id));

  // ── Report ─────────────────────────────────────────────────────────────────
  console.log('\n[reset] BUILT-IN PROJECTS');
  for (const p of projects) {
    const pid = String(p._id);
    const status = keptProjects.includes(p) ? 'KEEP  ' : 'DELETE';
    const firstVideo = (p.videos as any[])?.[0];
    const tmplRaw = firstVideo?.baseTemplateId;
    const tmplName = tmplRaw && typeof tmplRaw === 'object' ? String(tmplRaw.name ?? '?') : '?';
    const tmplId = tmplRaw && typeof tmplRaw === 'object' ? String(tmplRaw._id ?? '?') : (tmplRaw ? String(tmplRaw) : '?');
    const credRaw = (p as any).creditId;
    const credId = credRaw && typeof credRaw === 'object' ? String(credRaw._id ?? '?') : (credRaw ? String(credRaw) : '(none)');
    console.log(`  [${status}] project=${pid} name="${p.projectName}"  template="${tmplName}" (${tmplId})  credit=${credId}`);
  }
  if (orphanTemplates.length) {
    console.log('\n[reset] ORPHAN BUILT-IN TEMPLATES (no linked Project)');
    for (const t of orphanTemplates) {
      console.log(`  [DELETE] template=${String(t._id)} name="${t.name}"`);
    }
  }

  console.log('\n[reset] plan');
  console.log(`  built-in Projects to delete:  ${deletedProjects.length}`);
  console.log(`  built-in Projects to keep:    ${keptProjects.length}`);
  console.log(`  Templates to delete (cascade + orphan): ${templatesToDelete.size}`);
  console.log(`  Credits to delete (cascade):  ${creditsToDelete.size}`);

  if (DRY_RUN) {
    console.log('\n[reset] dry-run — no writes performed.');
    await mongoose.disconnect();
    return;
  }

  // ── Execute deletes in dependency order: Projects → Templates → Credits ───
  let projectsDeleted = 0;
  for (const p of deletedProjects) {
    await p.deleteOne();
    projectsDeleted++;
  }

  let templatesDeleted = 0;
  for (const tid of templatesToDelete) {
    const t = await TemplateModel.findById(tid);
    if (t) {
      await t.deleteOne();
      templatesDeleted++;
    }
  }

  let creditsDeleted = 0;
  for (const cid of creditsToDelete) {
    const c = await CreditModel.findById(cid);
    if (c) {
      await c.deleteOne();
      creditsDeleted++;
    }
  }

  console.log('\n[reset] done');
  console.log(`  Projects deleted:  ${projectsDeleted}`);
  console.log(`  Templates deleted: ${templatesDeleted}`);
  console.log(`  Credits deleted:   ${creditsDeleted}`);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('[reset] failed:', err);
  process.exit(1);
});
