/**
 * Backfills userId on all Project, Credit, Template, ChatSession, and Media records
 * that have no userId or have the legacy 'dev-user-001' placeholder.
 *
 * Uses the first real user in better-auth's 'user' collection as the target userId.
 *
 * Run from server/:
 *   npx tsx -r tsconfig-paths/register scripts/migrate-userId.ts
 * or via:
 *   npm run migrate:userId
 */
import 'dotenv/config';
import mongoose from 'mongoose';

const DEV_PLACEHOLDER = 'dev-user-001';

async function main(): Promise<void> {
  const MONGO_URL =
    process.env.MONGO_URI ??
    `mongodb://${process.env.MONGO_HOST ?? 'localhost'}:${process.env.MONGO_PORT ?? 27017}/${process.env.MONGO_DB ?? 'moviecredits'}`;

  console.log('[migrate] Connecting to MongoDB...');
  await mongoose.connect(MONGO_URL);
  console.log('[migrate] Connected.');

  const db = mongoose.connection.db!;

  // Find the first real user from better-auth's 'user' collection (singular, as named by mongodbAdapter)
  const firstUser = await db.collection('user').findOne(
    { email: { $exists: true } },
    { sort: { createdAt: 1 }, projection: { _id: 1, email: 1, name: 1 } },
  );

  if (!firstUser) {
    console.error('[migrate] No users found in the "user" collection. Aborting.');
    process.exit(1);
  }

  const targetUserId = String(firstUser._id);
  console.log(`[migrate] Target userId: ${targetUserId} (${firstUser.email ?? firstUser.name ?? 'unknown'})`);

  const needsMigration = {
    $or: [
      { userId: { $exists: false } },
      { userId: null },
      { userId: '' },
      { userId: DEV_PLACEHOLDER },
    ],
  };

  // Mongoose pluralises model names: Project→projects, Credit→credits, etc.
  const collections = [
    { name: 'projects',     label: 'Project' },
    { name: 'credits',      label: 'Credit' },
    { name: 'templates',    label: 'Template' },
    { name: 'chatsessions', label: 'ChatSession' },
    { name: 'medias',       label: 'Media' },
  ];

  for (const { name, label } of collections) {
    const col = db.collection(name);
    const count = await col.countDocuments(needsMigration);

    if (count === 0) {
      console.log(`[migrate] ${label}: nothing to migrate — all records already have a valid userId.`);
      continue;
    }

    console.log(`[migrate] ${label}: ${count} record(s) need migration.`);

    // Preview up to 10 records being updated
    const preview = await col
      .find(needsMigration, { projection: { _id: 1, userId: 1 } })
      .limit(10)
      .toArray();
    for (const doc of preview) {
      console.log(`  _id=${doc._id}  current userId="${doc.userId ?? '(missing)'}"`);
    }
    if (count > 10) console.log(`  ... and ${count - 10} more`);

    const result = await col.updateMany(needsMigration, { $set: { userId: targetUserId } });
    console.log(`[migrate] ${label}: updated ${result.modifiedCount} record(s) → userId="${targetUserId}"`);
  }

  console.log('[migrate] Done.');
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('[migrate] Fatal error:', err);
  process.exit(1);
});
