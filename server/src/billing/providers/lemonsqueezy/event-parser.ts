import { getPlanIdForVariant } from '../../plan-mapping';
import type { NormalizedEvent, NormalizedEventKind, NormalizedStatus } from '../../types';

// LSq status → normalized status. Kept as a simple map; unknown values pass
// through as 'active' so we don't silently strip legitimate access.
const STATUS_MAP: Record<string, NormalizedStatus> = {
  on_trial: 'on_trial',
  active: 'active',
  paused: 'paused',
  past_due: 'past_due',
  cancelled: 'cancelled',
  unpaid: 'unpaid',
  expired: 'expired',
};

// LSq event name → our normalized kind. Events we don't care about return null.
const EVENT_MAP: Record<string, NormalizedEventKind | null> = {
  subscription_created: 'subscription.created',
  subscription_updated: 'subscription.updated',
  subscription_cancelled: 'subscription.cancelled',
  subscription_resumed: 'subscription.updated',
  subscription_expired: 'subscription.expired',
  subscription_paused: 'subscription.updated',
  subscription_unpaused: 'subscription.updated',
  subscription_payment_success: 'payment.succeeded',
  subscription_payment_failed: 'payment.failed',
  // We ignore order_*, license_key_*, subscription_plan_changed
};

function toMs(iso: string | null | undefined): number | undefined {
  if (!iso) return undefined;
  const t = Date.parse(iso);
  return Number.isFinite(t) ? t : undefined;
}

interface LSqPayload {
  meta?: {
    event_name?: string;
    custom_data?: Record<string, string>;
    test_mode?: boolean;
    webhook_id?: string;
  };
  data?: {
    id?: string;
    type?: string;
    attributes?: Record<string, any>;
    relationships?: Record<string, any>;
  };
}

// ── Parse LSq webhook payload → NormalizedEvent (or null if uninteresting) ────
// Branch on subscription_payment_ BEFORE subscription_ (payment events carry an
// invoice, whose data.id is the invoice id, not the subscription id).
export function parseLemonSqueezyEvent(rawBody: Buffer): NormalizedEvent | null {
  let payload: LSqPayload;
  try {
    payload = JSON.parse(rawBody.toString('utf8'));
  } catch {
    return null;
  }

  const eventName = payload.meta?.event_name ?? '';
  const kind = EVENT_MAP[eventName];
  if (!kind) return null;

  const data = payload.data;
  const attrs = data?.attributes ?? {};

  // For payment events, the "data" object is a subscription-invoice, not a
  // subscription. Its subscription_id attribute is the one we care about.
  const isPayment = eventName.startsWith('subscription_payment_');
  const subscriptionId = isPayment
    ? String(attrs.subscription_id ?? '')
    : (data?.type === 'subscriptions' ? String(data?.id ?? '') : '');

  // custom_data values arrive as strings even if numbers went in.
  const userId = payload.meta?.custom_data?.user_id?.toString();

  const variantId = attrs.variant_id != null ? String(attrs.variant_id) : undefined;
  const planId = variantId ? getPlanIdForVariant('lemonsqueezy', variantId) : undefined;

  // updatedAt is what the monotonic guard uses. Payment-event updated_at maps
  // 1:1 to the invoice; subscription-event updated_at maps 1:1 to the sub.
  const updatedAt = toMs(attrs.updated_at) ?? Date.now();

  const status = STATUS_MAP[String(attrs.status ?? '').toLowerCase()];

  const evt: NormalizedEvent = {
    kind,
    provider: 'lemonsqueezy',
    // Dedupe on webhook_id if we have it (LSq's most stable per-delivery id),
    // otherwise fall back to event + subscription + updated_at.
    dedupeKey: payload.meta?.webhook_id
      ? `lsq:${payload.meta.webhook_id}`
      : `lsq:${eventName}:${subscriptionId || data?.id}:${updatedAt}`,
    updatedAt,
    userId,
    userEmail: attrs.user_email ? String(attrs.user_email) : undefined,
    customerId: attrs.customer_id != null ? String(attrs.customer_id) : undefined,
    subscriptionId: subscriptionId || undefined,
    variantId,
    planId,
    status,
    testMode: payload.meta?.test_mode === true,
    raw: payload,
  };

  if (!isPayment) {
    // Subscription-shaped payloads carry period + trial + grace-period fields.
    evt.currentPeriodEnd = toMs(attrs.renews_at);
    evt.trialEndsAt = toMs(attrs.trial_ends_at);
    evt.endsAt = toMs(attrs.ends_at);
  } else {
    // Payment events don't include renews_at directly; the invoice's next
    // billing period arrives via the accompanying subscription_updated event
    // in most flows. But 'billing_reason' + 'created_at' let us reset counters
    // now — we treat the invoice's created_at as period start.
    evt.currentPeriodEnd = toMs(attrs.created_at);
  }

  return evt;
}
