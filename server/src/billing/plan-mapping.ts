import type { PaidPlanId, PlanId } from './types';

// ── Internal plan ↔ provider variant mapping ──────────────────────────────────
// Central, single-source mapping so the rest of the code never references a
// provider-specific variant ID directly. Adding a provider means adding a
// column here; adding a plan means adding a row.

type VariantMap = Partial<Record<PaidPlanId, string | undefined>>;

// Loaded lazily so tests can mutate env vars before this file initializes.
function lemonsqueezyVariants(): VariantMap {
  return {
    basic: process.env.LEMONSQUEEZY_BASIC_VARIANT_ID?.trim() || undefined,
    pro: process.env.LEMONSQUEEZY_PRO_VARIANT_ID?.trim() || undefined,
  };
}

export function getVariantIdForPlan(provider: string, planId: PaidPlanId): string {
  const table = provider === 'lemonsqueezy' ? lemonsqueezyVariants() : {};
  const variantId = table[planId];
  if (!variantId) {
    throw new Error(
      `[billing] Missing variant ID for provider="${provider}" plan="${planId}". ` +
      `Set the appropriate LEMONSQUEEZY_${planId.toUpperCase()}_VARIANT_ID env var.`,
    );
  }
  return variantId;
}

export function getPlanIdForVariant(provider: string, variantId: string): PlanId | undefined {
  const table = provider === 'lemonsqueezy' ? lemonsqueezyVariants() : {};
  const match = (Object.entries(table) as Array<[PaidPlanId, string | undefined]>)
    .find(([, v]) => v === variantId);
  return match?.[0];
}
