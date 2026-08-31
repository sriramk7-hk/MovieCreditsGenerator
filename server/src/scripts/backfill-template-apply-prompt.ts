/**
 * One-shot backfill — populates `applyPrompt` on every existing built-in
 * Template by deriving a structural summary from its linked Project's video
 * composition. Idempotent: skips Templates that already have a non-empty
 * `applyPrompt`.
 *
 * Run from server/:
 *   npx ts-node -r tsconfig-paths/register src/scripts/backfill-template-apply-prompt.ts [--dry-run]
 *
 * Uses the same `deriveStructuralPrompt` helper the save controller now calls
 * when a developer publishes without typing a prompt — so backfilled prompts
 * and future auto-derived prompts are shape-identical.
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { TemplateModel } from '../models/Template.model';
import { ProjectModel } from '../models/Project.model';
import { deriveStructuralPrompt } from '../services/template-apply.service';
import { mergeTemplate } from '@shared/utils/mergeTemplate';
import type { TemplateObject } from '@shared/types/template.types';

const DRY_RUN = process.argv.includes('--dry-run');

async function main() {
  // Match the app's connection pattern (server/src/utils/db.ts): prefer full
  // MONGO_URI, fall back to host/port/db triplet.
  const uri = process.env.MONGO_URI
    ?? `mongodb://${process.env.MONGO_HOST}:${process.env.MONGO_PORT}/${process.env.MONGO_DB}`;
  if (!uri || uri.startsWith('mongodb://undefined')) {
    throw new Error('MONGO_URI (or MONGO_HOST/MONGO_PORT/MONGO_DB) must be set');
  }
  await mongoose.connect(uri);
  console.log(`[backfill] connected (${DRY_RUN ? 'DRY RUN' : 'LIVE'})`);

  let scanned = 0;
  let backfilled = 0;
  let skippedAlreadySet = 0;
  let skippedNoProject = 0;
  let skippedMultipleProjects = 0;

  const cursor = TemplateModel.find({ isBuiltIn: true }).cursor();
  for (let template = await cursor.next(); template; template = await cursor.next()) {
    scanned++;
    const existing = (template as any).applyPrompt as string | undefined;
    if (existing && existing.trim().length > 0) {
      skippedAlreadySet++;
      continue;
    }

    // Locate the built-in project(s) whose first video references this template.
    const projects = await ProjectModel.find({
      isBuiltIn: true,
      'videos.baseTemplateId': template._id,
    });
    if (projects.length === 0) {
      skippedNoProject++;
      console.warn(`[backfill] template ${template._id} (${template.name}) — no linked built-in project; skipping.`);
      continue;
    }
    if (projects.length > 1) {
      skippedMultipleProjects++;
      console.warn(`[backfill] template ${template._id} (${template.name}) — ${projects.length} linked built-in projects; skipping (ambiguous).`);
      continue;
    }

    const project = projects[0];
    const video = (project.videos as any[])?.find(
      (v: any) => String(v.baseTemplateId) === String(template._id),
    ) ?? (project.videos as any[])?.[0];
    if (!video) {
      skippedNoProject++;
      console.warn(`[backfill] template ${template._id} (${template.name}) — linked project has no video; skipping.`);
      continue;
    }

    const merged = mergeTemplate(
      template.toObject() as unknown as TemplateObject,
      (video.templateModifications ?? {}) as Partial<TemplateObject>,
    );
    const derived = deriveStructuralPrompt(
      { sequences: video.sequences, freeElements: video.freeElements },
      merged,
    );

    console.log(`[backfill] template ${template._id} (${template.name}) — derived ${derived.length} chars`);

    if (!DRY_RUN) {
      (template as any).applyPrompt = derived;
      await template.save();
    }
    backfilled++;
  }

  console.log('\n[backfill] summary');
  console.log(`  built-in templates scanned:               ${scanned}`);
  console.log(`  ${DRY_RUN ? 'would be ' : ''}backfilled:                       ${backfilled}`);
  console.log(`  skipped (applyPrompt already set):        ${skippedAlreadySet}`);
  console.log(`  skipped (no linked built-in project):     ${skippedNoProject}`);
  console.log(`  skipped (multiple linked projects):       ${skippedMultipleProjects}`);
  if (DRY_RUN) console.log('  (dry-run — no writes performed)');

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('[backfill] failed:', err);
  process.exit(1);
});
