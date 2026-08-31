/**
 * One-shot migration script — aligns existing Project docs with the tightened
 * schema shipped by the "developer-friendly cleanup" refactor.
 *
 * Run from server/:
 *   npx ts-node -r tsconfig-paths/register src/scripts/migrate-project-schema.ts [--dry-run]
 *
 * What it does (idempotent — safe to re-run):
 *   A) For any video with `sequences: []`, seeds a default full-credits scroll
 *      sequence with a renderManifest built from the project's Credit. This
 *      upholds the new "sequences is a non-empty invariant" contract so the
 *      retired legacy calculateLayout render path can no longer be reached.
 *   B) Scrubs stray `_id` fields Mongoose auto-added to `sequenceOverrides`
 *      subdocuments (from the missing `{_id:false}` bug that this refactor
 *      closes). Only future writes get {_id:false} — existing docs need this
 *      cleanup pass.
 *   C) Scrubs stray `_id` fields from any inline `renderManifest[].ornament`
 *      subdoc for the same reason.
 *
 * Mirrors the manifest-building loop in
 * `server/src/controllers/ingestion.controller.ts` (confirmIngest) so migrated
 * videos are indistinguishable from freshly-ingested ones.
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';
import { ProjectModel } from '../models/Project.model';
import { CreditModel } from '../models/Credit.model';

const DRY_RUN = process.argv.includes('--dry-run');

interface ManifestItemShape {
  targetId: string;
  itemType: 'role' | 'text-block';
  order: number;
  textContent?: string;
}

function buildRenderManifest(credit: any): ManifestItemShape[] {
  const manifest: ManifestItemShape[] = [];
  if (!credit?.departments) return manifest;
  let order = 0;
  for (const dept of credit.departments) {
    for (const item of dept.roles ?? []) {
      manifest.push({
        targetId: String(item._id),
        itemType: item.itemType === 'text-block' ? 'text-block' : 'role',
        order: order++,
        ...(item.itemType === 'text-block' ? { textContent: item.textContent ?? '' } : {}),
      });
    }
  }
  return manifest;
}

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('MONGODB_URI is not set');
  await mongoose.connect(uri);
  console.log(`[migrate] connected (${DRY_RUN ? 'DRY RUN' : 'LIVE'})`);

  let projectsScanned = 0;
  let projectsMutated = 0;
  let sequencesSeeded = 0;
  let sequenceOverrideIdsStripped = 0;
  let manifestOrnamentIdsStripped = 0;

  const cursor = ProjectModel.find({}).cursor();
  for (let project = await cursor.next(); project; project = await cursor.next()) {
    projectsScanned++;
    let mutated = false;
    const credit = project.creditId
      ? await CreditModel.findById(project.creditId).lean()
      : null;

    for (const video of (project.videos ?? []) as any[]) {
      // A) sequences invariant — seed default scroll if empty
      if (!Array.isArray(video.sequences) || video.sequences.length === 0) {
        const renderManifest = buildRenderManifest(credit);
        video.sequences = [
          {
            id: uuidv4(),
            type: 'scroll',
            durationInSeconds: 120,
            label: 'Credits Roll',
            isSelectiveScroll: renderManifest.length > 0,
            renderManifest,
          },
        ];
        sequencesSeeded++;
        mutated = true;
        console.log(
          `[migrate] seeded scroll on project ${project._id} video ${video._id ?? video.id}` +
          ` (manifest items: ${renderManifest.length})`,
        );
      }

      // B) strip stray _id on sequenceOverrides subdocs
      for (const seq of video.sequences as any[]) {
        const so = seq.sequenceOverrides;
        if (so && typeof so === 'object' && so._id !== undefined) {
          delete so._id;
          sequenceOverrideIdsStripped++;
          mutated = true;
        }

        // C) strip stray _id on manifest ornament subdocs
        for (const item of (seq.renderManifest ?? []) as any[]) {
          if (item.ornament && typeof item.ornament === 'object' && item.ornament._id !== undefined) {
            delete item.ornament._id;
            manifestOrnamentIdsStripped++;
            mutated = true;
          }
        }
      }
    }

    if (mutated && !DRY_RUN) {
      project.markModified('videos');
      await project.save();
      projectsMutated++;
    } else if (mutated) {
      projectsMutated++;
    }
  }

  console.log('\n[migrate] summary');
  console.log(`  projects scanned:                   ${projectsScanned}`);
  console.log(`  projects ${DRY_RUN ? 'would be ' : ''}mutated:  ${projectsMutated}`);
  console.log(`  videos seeded with scroll:          ${sequencesSeeded}`);
  console.log(`  sequenceOverrides._id stripped:     ${sequenceOverrideIdsStripped}`);
  console.log(`  manifest ornament._id stripped:     ${manifestOrnamentIdsStripped}`);
  if (DRY_RUN) console.log('  (dry-run — no writes performed)');

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('[migrate] failed:', err);
  process.exit(1);
});
