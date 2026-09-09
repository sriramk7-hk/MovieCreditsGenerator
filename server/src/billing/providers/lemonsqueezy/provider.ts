import {
  createCheckout,
  getSubscription,
} from '@lemonsqueezy/lemonsqueezy.js';
import { initLemonSqueezy, getStoreId } from './client';
import { verifyLemonSqueezySignature } from './signature';
import { parseLemonSqueezyEvent } from './event-parser';
import { getVariantIdForPlan } from '../../plan-mapping';
import type {
  CheckoutParams,
  NormalizedEvent,
  PaymentProvider,
  PortalParams,
} from '../../types';

export class LemonSqueezyProvider implements PaymentProvider {
  readonly name = 'lemonsqueezy';

  constructor() {
    initLemonSqueezy();
  }

  // ── Checkout ─────────────────────────────────────────────────────────────
  async createCheckoutUrl(params: CheckoutParams): Promise<{ url: string }> {
    const storeId = getStoreId();
    const variantId = getVariantIdForPlan(this.name, params.planId);

    const { data, error } = await createCheckout(storeId, variantId, {
      checkoutOptions: {
        embed: false,
        media: false,
        logo: true,
      },
      checkoutData: {
        email: params.email,
        // custom_data lives on `meta` in webhooks — this is how we find the
        // user later. Everything comes back stringified.
        custom: { user_id: params.userId },
      },
      productOptions: {
        // Lock the checkout to this variant so the user can't swap plans.
        enabledVariants: [Number(variantId)],
        redirectUrl: params.successUrl,
      },
    });

    if (error || !data?.data?.attributes?.url) {
      throw new Error(`[lemonsqueezy] createCheckout failed: ${error?.message ?? 'unknown'}`);
    }

    return { url: data.data.attributes.url };
  }

  // ── Portal ───────────────────────────────────────────────────────────────
  // Uses the hosted Customer Portal. The signed URL expires after 24h — never
  // persist it; always fetch fresh on click.
  async createPortalUrl(params: PortalParams): Promise<{ url: string }> {
    if (!params.subscriptionId) {
      // No subscription yet — the unsigned store portal works but sends the
      // user through an email magic-link login. Better UX is to prompt them
      // to upgrade first.
      throw new Error('No active subscription — upgrade first to access the billing portal.');
    }

    const { data, error } = await getSubscription(params.subscriptionId);
    if (error || !data?.data?.attributes?.urls?.customer_portal) {
      throw new Error(`[lemonsqueezy] getSubscription failed: ${error?.message ?? 'no portal URL'}`);
    }

    return { url: data.data.attributes.urls.customer_portal };
  }

  // ── Webhook ──────────────────────────────────────────────────────────────
  verifyWebhookSignature(
    rawBody: Buffer,
    headers: Record<string, string | string[] | undefined>,
  ): boolean {
    return verifyLemonSqueezySignature(rawBody, headers);
  }

  parseWebhookEvent(rawBody: Buffer): NormalizedEvent | null {
    return parseLemonSqueezyEvent(rawBody);
  }
}
