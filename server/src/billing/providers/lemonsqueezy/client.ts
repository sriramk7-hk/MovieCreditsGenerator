import { lemonSqueezySetup } from '@lemonsqueezy/lemonsqueezy.js';

// API keys authenticate a *user*, not a store. Keys expire after 1 year — note
// the renewal date somewhere the team will see it.
//
// Test-mode keys have no distinct prefix (unlike Stripe's sk_test_), so which
// world you're in is determined entirely by the key. Confirm via a real
// checkout — the resulting webhook payload has `test_mode: true`.

let _initialised = false;

export function initLemonSqueezy(): void {
  if (_initialised) return;

  const apiKey = process.env.LEMONSQUEEZY_API_KEY;
  const storeId = process.env.LEMONSQUEEZY_STORE_ID;
  const webhookSecret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
  const basicVariant = process.env.LEMONSQUEEZY_BASIC_VARIANT_ID;
  const proVariant = process.env.LEMONSQUEEZY_PRO_VARIANT_ID;

  if (!apiKey) {
    console.warn('[lemonsqueezy] LEMONSQUEEZY_API_KEY is not set — checkout/portal calls will fail');
    return;
  }

  lemonSqueezySetup({
    apiKey,
    onError: (err) => {
      console.error('[lemonsqueezy] SDK error:', err);
    },
  });

  _initialised = true;

  console.log(
    `[lemonsqueezy] initialised — store=${storeId ?? 'MISSING'} ` +
    `webhook_secret=${webhookSecret ? 'set' : 'MISSING'} ` +
    `basic_variant=${basicVariant ? 'set' : 'MISSING'} ` +
    `pro_variant=${proVariant ? 'set' : 'MISSING'}`,
  );

  if (!storeId || !webhookSecret || !basicVariant || !proVariant) {
    console.warn(
      '[lemonsqueezy] One or more required env vars are missing — see server/.env.example',
    );
  }
}

export function getStoreId(): string {
  const storeId = process.env.LEMONSQUEEZY_STORE_ID;
  if (!storeId) {
    throw new Error('[billing] LEMONSQUEEZY_STORE_ID is not set');
  }
  return storeId;
}
