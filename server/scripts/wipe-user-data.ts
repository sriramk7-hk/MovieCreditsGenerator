/**
 * Wipe user data from MongoDB while preserving built-in / system content.
 *
 * Deletes:
 *   - better-auth: user, account, session, verification
 *   - Mongoose models: Credit (all), ChatSession (all), WebhookEvent (all),
 *     Project/Template/ReferenceProject where isBuiltIn !== true,
 *     Media where source = 'user_upload'
 *
 * Keeps:
 *   - Project/Template/ReferenceProject where isBuiltIn = true
 *   - Media where source = 'preinstalled'
 *   - FreeElementAsset (all — shared library, no user ownership)
 *
 * Run from server/:
 *   npm run wipe:user-data              → dry-run (no writes)
 *   npm run wipe:user-data -- --yes     → actually delete
 *   CONFIRM_WIPE=yes npm run wipe:user-data
 */
import 'dotenv/config';
import mongoose from 'mongoose';

// Load Mongoose model definitions so their collection names are registered.
import { ProjectModel } from '../src/models/Project.model';
import { TemplateModel } from '../src/models/Template.model';
import { CreditModel } from '../src/models/Credit.model';
import { ChatSessionModel } from '../src/models/ChatSession.model';
import { MediaModel } from '../src/models/Media.model';
import { ReferenceProjectModel } from '../src/models/ReferenceProject.model';
import { FreeElementAssetModel } from '../src/models/FreeElementAsset.model';
import { WebhookEventModel } from '../src/models/WebhookEvent.model';

// ── CLI + env parsing ─────────────────────────────────────────────────────────
const CONFIRM = process.argv.includes('--yes') || process.env.CONFIRM_WIPE === 'yes';

// ── Helpers ───────────────────────────────────────────────────────────────────
function line(label: string, count: number, total?: number): string {
  const padded = label.padEnd(46, ' ');
  const detail = total !== undefined ? `${count} of ${total} total` : String(count);
  return `  ${padded}: ${detail}`;
}

async function main(): Promise<void> {
  const MONGO_URL =
    process.env.MONGO_URI ??
    `mongodb://${process.env.MONGO_HOST ?? 'localhost'}:${process.env.MONGO_PORT ?? 27017}/${process.env.MONGO_DB ?? 'moviecredits'}`;

  console.log('[wipe] Connecting to MongoDB...');
  await mongoose.connect(MONGO_URL);
  const db = mongoose.connection.db!;
  const host = mongoose.connection.host;

  console.log(`[wipe] Target DB: ${db.databaseName} on ${host}`);
  console.log('');

  // ── Pre-flight counts ──────────────────────────────────────────────────────
  const userColl = db.collection('user');
  const accountColl = db.collection('account');
  const sessionColl = db.collection('session');
  const verificationColl = db.collection('verification');

  const userN         = await userColl.countDocuments({});
  const accountN      = await accountColl.countDocuments({});
  const sessionN      = await sessionColl.countDocuments({});
  const verificationN = await verificationColl.countDocuments({});
  const creditN       = await CreditModel.countDocuments({});
  const chatN         = await ChatSessionModel.countDocuments({});
  const webhookN      = await WebhookEventModel.countDocuments({});

  const projectDelN   = await ProjectModel.countDocuments({ isBuiltIn: { $ne: true } });
  const projectTotal  = await ProjectModel.countDocuments({});
  const projectKeepN  = projectTotal - projectDelN;

  const templateDelN  = await TemplateModel.countDocuments({ isBuiltIn: { $ne: true } });
  const templateTotal = await TemplateModel.countDocuments({});
  const templateKeepN = templateTotal - templateDelN;

  const refDelN       = await ReferenceProjectModel.countDocuments({ isBuiltIn: { $ne: true } });
  const refTotal      = await ReferenceProjectModel.countDocuments({});
  const refKeepN      = refTotal - refDelN;

  const mediaDelN     = await MediaModel.countDocuments({ source: 'user_upload' });
  const mediaKeepN    = await MediaModel.countDocuments({ source: 'preinstalled' });
  const mediaTotal    = await MediaModel.countDocuments({});

  const freeElementN  = await FreeElementAssetModel.countDocuments({});

  // ── Print report ──────────────────────────────────────────────────────────
  console.log('Will DELETE:');
  console.log(line('user',                          userN));
  console.log(line('account',                       accountN));
  console.log(line('session',                       sessionN));
  console.log(line('verification',                  verificationN));
  console.log(line('credits',                       creditN));
  console.log(line('chatsessions',                  chatN));
  console.log(line('webhookevents',                 webhookN));
  console.log(line('projects (isBuiltIn ≠ true)',   projectDelN,  projectTotal));
  console.log(line('templates (isBuiltIn ≠ true)',  templateDelN, templateTotal));
  console.log(line('referenceprojects (isBuiltIn ≠ true)', refDelN, refTotal));
  console.log(line('medias (source = user_upload)', mediaDelN,    mediaTotal));
  console.log('');
  console.log('Will KEEP:');
  console.log(line('projects (isBuiltIn = true)',          projectKeepN));
  console.log(line('templates (isBuiltIn = true)',         templateKeepN));
  console.log(line('referenceprojects (isBuiltIn = true)', refKeepN));
  console.log(line('medias (source = preinstalled)',       mediaKeepN));
  console.log(line('freeelementassets (all)',              freeElementN));
  console.log('');

  if (!CONFIRM) {
    console.log('[wipe] Dry-run only. Re-run with `-- --yes` (or set CONFIRM_WIPE=yes) to execute.');
    await mongoose.disconnect();
    return;
  }

  // ── Execute ───────────────────────────────────────────────────────────────
  console.log('[wipe] Confirmed. Deleting...');

  const results = {
    webhookevents:     (await WebhookEventModel.deleteMany({})).deletedCount ?? 0,
    chatsessions:      (await ChatSessionModel.deleteMany({})).deletedCount ?? 0,
    credits:           (await CreditModel.deleteMany({})).deletedCount ?? 0,
    medias:            (await MediaModel.deleteMany({ source: 'user_upload' })).deletedCount ?? 0,
    referenceprojects: (await ReferenceProjectModel.deleteMany({ isBuiltIn: { $ne: true } })).deletedCount ?? 0,
    projects:          (await ProjectModel.deleteMany({ isBuiltIn: { $ne: true } })).deletedCount ?? 0,
    templates:         (await TemplateModel.deleteMany({ isBuiltIn: { $ne: true } })).deletedCount ?? 0,
    verification:      (await verificationColl.deleteMany({})).deletedCount ?? 0,
    session:           (await sessionColl.deleteMany({})).deletedCount ?? 0,
    account:           (await accountColl.deleteMany({})).deletedCount ?? 0,
    user:              (await userColl.deleteMany({})).deletedCount ?? 0,
  };

  console.log('');
  console.log('[wipe] Done. Deleted:');
  for (const [k, v] of Object.entries(results)) {
    console.log(line(k, v));
  }

  // ── Post-wipe verification ────────────────────────────────────────────────
  console.log('');
  console.log('[wipe] Post-wipe counts (KEEP totals should be unchanged):');
  console.log(line('projects (isBuiltIn = true)',          await ProjectModel.countDocuments({ isBuiltIn: true })));
  console.log(line('templates (isBuiltIn = true)',         await TemplateModel.countDocuments({ isBuiltIn: true })));
  console.log(line('referenceprojects (isBuiltIn = true)', await ReferenceProjectModel.countDocuments({ isBuiltIn: true })));
  console.log(line('medias (source = preinstalled)',       await MediaModel.countDocuments({ source: 'preinstalled' })));
  console.log(line('freeelementassets (all)',              await FreeElementAssetModel.countDocuments({})));

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error('[wipe] Fatal:', err);
  process.exit(1);
});
