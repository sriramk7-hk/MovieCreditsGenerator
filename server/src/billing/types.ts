import type { PLANS } from '../types/app.types';

// ── Plan identifiers ───────────────────────────────────────────────────────────
// Internal plan tiers. 'free' is the implicit default and has no paid checkout.
export type PaidPlanId = Exclude<PLANS, 'free' | 'enterprise'>; // 'basic' | 'pro'
export type PlanId = PLANS;

// ── Normalized subscription lifecycle status ──────────────────────────────────
// Provider-agnostic. Each provider maps its own status strings into this union.
// Kept close to the Lemon Squeezy vocabulary because it's the richer of the two
// (Stripe's 'canceled' collapses into cancelled_grace / expired here).
export type NormalizedStatus =
  | 'on_trial'
  | 'active'
  | 'past_due'
  | 'paused'
  | 'cancelled'   // still has access until endsAt
  | 'unpaid'
  | 'expired';

// ── Normalized event that every provider must produce ─────────────────────────
// This is the ONLY shape the event handler consumes. Adding a provider means
// mapping its webhook payloads into this union — nothing else changes.
export type NormalizedEventKind =
  | 'subscription.created'
  | 'subscription.updated'
  | 'subscription.cancelled'
  | 'subscription.expired'
  | 'payment.succeeded'
  | 'payment.failed';

export interface NormalizedEvent {
  kind: NormalizedEventKind;
  provider: string;               // 'lemonsqueezy' | 'stripe' | ...
  dedupeKey: string;              // unique per delivery — event_id or hash
  updatedAt: number;              // ms since epoch — used to reject stale events
  userId?: string;                // extracted from custom_data or resolved by email/customerId
  userEmail?: string;             // fallback resolver when userId missing
  customerId?: string;            // provider-side customer id
  subscriptionId?: string;        // provider-side subscription id
  variantId?: string;             // provider-side price/variant id
  planId?: PlanId;                // internal plan tier the variantId maps to
  status?: NormalizedStatus;
  currentPeriodEnd?: number;      // ms since epoch — next renewal
  endsAt?: number;                // ms since epoch — end of grace period (cancelled)
  trialEndsAt?: number;           // ms since epoch — end of trial
  testMode?: boolean;             // never grant access on test-mode events in prod
  raw: unknown;                   // full original payload for auditing
}

// ── Provider interface ────────────────────────────────────────────────────────
// A billing provider translates between our app and an external payment system.
// Kept intentionally small — anything not on this interface is provider-agnostic
// business logic and lives in event-handler.ts / entitlements.ts.
export interface CheckoutParams {
  userId: string;
  email: string;
  planId: PaidPlanId;
  successUrl: string;
  cancelUrl: string;
}

export interface PortalParams {
  userId: string;
  customerId?: string;
  subscriptionId?: string;
  returnUrl: string;
}

export interface PaymentProvider {
  /** Machine-readable name — used for logging + dedupe keys. */
  readonly name: string;

  /** Create a hosted checkout URL. Never call the provider from the browser. */
  createCheckoutUrl(params: CheckoutParams): Promise<{ url: string }>;

  /**
   * Return a URL for the hosted customer portal (billing history, cancel,
   * payment method update). URLs may be signed and expire — always fetch fresh
   * and never persist to the DB.
   */
  createPortalUrl(params: PortalParams): Promise<{ url: string }>;

  /**
   * Verify a webhook delivery. Must be constant-time and length-guarded so a
   * malformed signature doesn't crash the request into a 500 (which then burns
   * provider retries).
   */
  verifyWebhookSignature(rawBody: Buffer, headers: Record<string, string | string[] | undefined>): boolean;

  /**
   * Parse a raw webhook body into a NormalizedEvent, or return null if the
   * event isn't relevant to us (unknown types, unrelated store, etc). The
   * event handler then applies the normalized event to the database.
   */
  parseWebhookEvent(rawBody: Buffer): NormalizedEvent | null;
}
