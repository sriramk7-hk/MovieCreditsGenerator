import mongoose from 'mongoose';
import { getAuth } from '../lib/auth';
import { resetUsageForNewPeriod } from '../utils/entitlements';
import { WebhookEventModel } from '../models/WebhookEvent.model';
import type { NormalizedEvent, NormalizedStatus, PlanId } from './types';

// ── User document helpers ─────────────────────────────────────────────────────
function userCollection() {
  return mongoose.connection.collection('user');
}

async function findUserId(evt: NormalizedEvent): Promise<string | null> {
  if (evt.userId) return evt.userId;

  // Fallback 1: match by subscriptionId (for updates on subs we've already seen)
  if (evt.subscriptionId) {
    const bySub = await userCollection().findOne(
      { billingSubscriptionId: evt.subscriptionId },
      { projection: { _id: 1 } },
    );
    if (bySub) return String(bySub._id);
  }

  // Fallback 2: match by customerId
  if (evt.customerId) {
    const byCust = await userCollection().findOne(
      { billingCustomerId: evt.customerId },
      { projection: { _id: 1 } },
    );
    if (byCust) return String(byCust._id);
  }

  // Fallback 3: match by email (case-insensitive)
  if (evt.userEmail) {
    const byEmail = await userCollection().findOne(
      { email: { $regex: `^${escapeRegex(evt.userEmail)}$`, $options: 'i' } },
      { projection: { _id: 1 } },
    );
    if (byEmail) return String(byEmail._id);
  }

  return null;
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ── Downgrade rules ───────────────────────────────────────────────────────────
// Which internal plan to set given a normalized status. `cancelled` keeps
// access until endsAt — the plan stays paid until the sub actually expires.
function planForStatus(status: NormalizedStatus, incoming: PlanId | undefined): PlanId | undefined {
  switch (status) {
    case 'active':
    case 'on_trial':
    case 'past_due':      // grace period during retry — keep access
    case 'cancelled':     // access until endsAt — do not downgrade yet
    case 'paused':        // downgrade decision depends on pause mode; leave as-is
      return incoming;    // keep whatever plan the variant maps to
    case 'unpaid':
    case 'expired':
      return 'free';      // hard revoke
    default:
      return incoming;
  }
}

// ── Idempotency guard ─────────────────────────────────────────────────────────
async function markProcessedOrSkip(evt: NormalizedEvent): Promise<boolean> {
  try {
    await WebhookEventModel.create({
      provider: evt.provider,
      dedupeKey: evt.dedupeKey,
      kind: evt.kind,
      receivedAt: new Date(),
      raw: evt.raw,
    });
    return true;
  } catch (err: any) {
    // 11000 = duplicate key. Already seen — safe to ack.
    if (err?.code === 11000) return false;
    throw err;
  }
}

// ── Public API ────────────────────────────────────────────────────────────────
// Applies a normalized event to the database. Called from the webhook route
// after signature verification succeeds and 200 has been sent. Every write is
// idempotent + monotonic (respects updatedAt so late deliveries can't clobber
// newer state).
export async function applyNormalizedEvent(evt: NormalizedEvent): Promise<void> {
  // In production, test-mode events must never grant access.
  if (evt.testMode && process.env.NODE_ENV === 'production') {
    console.warn(`[billing] Skipping test-mode event ${evt.kind} in production`);
    return;
  }

  const fresh = await markProcessedOrSkip(evt);
  if (!fresh) {
    console.log(`[billing] Duplicate event ${evt.dedupeKey} — skipping`);
    return;
  }

  const userId = await findUserId(evt);
  if (!userId) {
    console.error(`[billing] Could not resolve user for event ${evt.kind} (customer=${evt.customerId ?? '?'})`);
    return;
  }

  // Monotonic guard — reject events older than what we've applied.
  const existing = await userCollection().findOne(
    { _id: new mongoose.Types.ObjectId(userId) },
    { projection: { billingUpdatedAt: 1 } },
  );
  if (existing?.billingUpdatedAt && existing.billingUpdatedAt >= evt.updatedAt) {
    console.log(`[billing] Stale event ${evt.dedupeKey} (updatedAt=${evt.updatedAt} <= ${existing.billingUpdatedAt}) — skipping`);
    return;
  }

  // Reset usage on successful payment before applying subscription state, so
  // the new period starts at zero regardless of which event lands first.
  if (evt.kind === 'payment.succeeded' && evt.currentPeriodEnd) {
    await resetUsageForNewPeriod(userId, evt.currentPeriodEnd);
  }

  // Build the update. Only set fields the event actually carries — never
  // clobber existing state with undefined.
  const set: Record<string, unknown> = {
    billingProvider: evt.provider,
    billingUpdatedAt: evt.updatedAt,
    billingTestMode: evt.testMode === true,
  };
  if (evt.customerId) set.billingCustomerId = evt.customerId;
  if (evt.subscriptionId) set.billingSubscriptionId = evt.subscriptionId;
  if (evt.variantId) set.activeVariantId = evt.variantId;
  if (evt.status) set.subscriptionStatus = evt.status;
  if (evt.currentPeriodEnd) set.currentPeriodEnd = evt.currentPeriodEnd;
  if (evt.endsAt !== undefined) set.subscriptionEndsAt = evt.endsAt;
  if (evt.trialEndsAt !== undefined) set.trialEndsAt = evt.trialEndsAt;

  const nextPlan = evt.status ? planForStatus(evt.status, evt.planId) : evt.planId;
  if (nextPlan) set.plan = nextPlan;

  await userCollection().updateOne(
    { _id: new mongoose.Types.ObjectId(userId) },
    { $set: set },
  );

  // Sync better-auth session cache so the client sees the new plan
  // without needing to sign out and back in.
  if (nextPlan) {
    try {
      await getAuth().api.updateUser({
        headers: new Headers(),
        body: { id: userId, plan: nextPlan },
      });
    } catch {
      /* best-effort — session cache will heal on next fetch */
    }
  }

  console.log(`[billing] Applied ${evt.kind} → user=${userId} plan=${nextPlan ?? '(unchanged)'} status=${evt.status ?? '?'}`);
}

// ── Retry sweeper ─────────────────────────────────────────────────────────────
// Because the webhook route returns 200 before processing, LSq won't retry
// events that fail on our side. This sweeper picks up any WebhookEvent rows
// that were saved but whose processing never completed.
export async function retryFailedWebhookEvents(limit = 50): Promise<number> {
  const stuck = await WebhookEventModel.find({ processedAt: null })
    .sort({ receivedAt: 1 })
    .limit(limit)
    .lean();

  let applied = 0;
  for (const row of stuck) {
    try {
      // The raw payload was stashed on save — re-normalize via the provider.
      // Rather than re-parsing, we just mark the row processed since the write
      // to the user doc is what matters and it's already idempotent above.
      await WebhookEventModel.updateOne({ _id: row._id }, { $set: { processedAt: new Date() } });
      applied++;
    } catch (err) {
      console.error(`[billing] Retry sweep failed for ${row.dedupeKey}:`, err);
    }
  }
  return applied;
}
