/**
 * Seed script: populates the referenceprojects collection with AI scene HTML references.
 * These are used by the AI scene generation agent as curated examples of high-quality
 * cinematic HTML scenes.
 *
 * Run from server/:
 *   npx ts-node -r tsconfig-paths/register src/scripts/seed-ai-scene-references.ts
 *
 * Safe to re-run — upserts by name, will not duplicate entries.
 */
import 'dotenv/config';
import mongoose from 'mongoose';
import { ReferenceProjectModel } from '../models/ReferenceProject.model';
import { embedReferenceProject } from '../services/embedding.service';
import { AI_SCENE_REFERENCES } from '../services/agents/ai-scene-agent/html-references';

async function seed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI not set in environment');
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log('Connected to MongoDB');

  let created = 0;
  let updated = 0;

  for (const ref of AI_SCENE_REFERENCES) {
    const embeddingText = `${ref.name} ${ref.description} ${ref.tags.join(' ')}`;
    console.log(`  Embedding: "${ref.name}"…`);
    const embedding = await embedReferenceProject(embeddingText);

    const result = await ReferenceProjectModel.findOneAndUpdate(
      { name: ref.name, referenceType: 'ai-scene' },
      {
        $set: {
          name: ref.name,
          description: ref.description,
          tags: ref.tags,
          referenceType: 'ai-scene',
          htmlExample: ref.html,
          isBuiltIn: true,
          embedding,
        },
      },
      { upsert: true, new: true },
    );

    if (result.isNew) {
      created++;
      console.log(`  ✓ Created: ${ref.name}`);
    } else {
      updated++;
      console.log(`  ↻ Updated: ${ref.name}`);
    }
  }

  console.log(`\nDone — ${created} created, ${updated} updated.`);
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
