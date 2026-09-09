import type { PaymentProvider } from './types';
import { LemonSqueezyProvider } from './providers/lemonsqueezy/provider';

// ── Provider registry ─────────────────────────────────────────────────────────
// The single place that knows which providers exist. Adding a new provider is
// two lines: import + entry in the switch.

let _cached: PaymentProvider | null = null;

export function getBillingProvider(): PaymentProvider {
  if (_cached) return _cached;

  const name = (process.env.BILLING_PROVIDER ?? 'lemonsqueezy').toLowerCase();

  switch (name) {
    case 'lemonsqueezy':
      _cached = new LemonSqueezyProvider();
      break;
    default:
      throw new Error(
        `[billing] Unknown provider "${name}". Set BILLING_PROVIDER to one of: lemonsqueezy`,
      );
  }

  console.log(`[billing] Provider initialised: ${_cached.name}`);
  return _cached;
}

// Test hook — reset the cached provider so subsequent calls re-read env.
export function _resetProviderForTesting(): void {
  _cached = null;
}
