import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { getBillingProvider, applyNormalizedEvent, type PaidPlanId } from '../billing';
import { createError } from '../middleware/error.middleware';

type AuthRequest = Request & { userId: string; email?: string };

function userCollection() {
  return mongoose.connection.collection('user');
}

// ── POST /api/v1/billing/checkout ─────────────────────────────────────────────
// Body: { planId: 'basic' | 'pro' }. Returns a hosted checkout URL that the
// client redirects to. The `custom_data.user_id` on the checkout is how the
// webhook links a payment back to the user — DO NOT trust the redirect for
// entitlement.
export async function createCheckoutSession(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { userId } = req as AuthRequest;
    const { planId } = req.body as { planId?: PaidPlanId };
    const clientUrl = process.env.CLIENT_URL ?? 'http://localhost:3000';

    if (!planId || (planId !== 'basic' && planId !== 'pro')) {
      throw createError('Invalid planId. Must be "basic" or "pro".', 400);
    }

    const userDoc = await userCollection().findOne({ _id: new mongoose.Types.ObjectId(userId) });
    if (!userDoc) throw createError('User not found', 404);

    const provider = getBillingProvider();
    const { url } = await provider.createCheckoutUrl({
      userId,
      email: String(userDoc.email ?? ''),
      planId,
      successUrl: `${clientUrl}/projects?upgraded=true`,
      cancelUrl: `${clientUrl}/plans`,
    });

    res.json({ success: true, data: { url } });
  } catch (error) {
    next(error);
  }
}

// ── POST /api/v1/billing/portal ───────────────────────────────────────────────
// Returns a signed URL to the provider's hosted customer portal. URLs expire
// (24h for LSq) — never persist them; fetch fresh on every click.
export async function createPortalSession(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { userId } = req as AuthRequest;
    const clientUrl = process.env.CLIENT_URL ?? 'http://localhost:3000';

    const userDoc = await userCollection().findOne({ _id: new mongoose.Types.ObjectId(userId) });
    if (!userDoc?.billingSubscriptionId) {
      throw createError('No billing account found. Please upgrade first.', 400);
    }

    const provider = getBillingProvider();
    const { url } = await provider.createPortalUrl({
      userId,
      customerId: userDoc.billingCustomerId as string | undefined,
      subscriptionId: userDoc.billingSubscriptionId as string,
      returnUrl: `${clientUrl}/projects`,
    });

    res.json({ success: true, data: { url } });
  } catch (error) {
    next(error);
  }
}

// ── GET /api/v1/billing/subscription ──────────────────────────────────────────
// Read-only view of the caller's subscription state. Used by the client after
// a successful checkout to poll until the webhook lands.
export async function getSubscription(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { userId } = req as AuthRequest;
    const userDoc = await userCollection().findOne(
      { _id: new mongoose.Types.ObjectId(userId) },
      {
        projection: {
          plan: 1,
          subscriptionStatus: 1,
          currentPeriodEnd: 1,
          subscriptionEndsAt: 1,
          trialEndsAt: 1,
          activeVariantId: 1,
          billingProvider: 1,
          billingTestMode: 1,
        },
      },
    );

    res.json({
      success: true,
      data: {
        plan: userDoc?.plan ?? 'free',
        status: userDoc?.subscriptionStatus ?? null,
        currentPeriodEnd: userDoc?.currentPeriodEnd ?? null,
        endsAt: userDoc?.subscriptionEndsAt ?? null,
        trialEndsAt: userDoc?.trialEndsAt ?? null,
        variantId: userDoc?.activeVariantId ?? null,
        provider: userDoc?.billingProvider ?? null,
        testMode: userDoc?.billingTestMode ?? null,
      },
    });
  } catch (error) {
    next(error);
  }
}

// ── POST /api/webhooks/billing ────────────────────────────────────────────────
// Mounted OUTSIDE the auth-guarded router and BEFORE express.json() with a
// route-level express.raw() so req.body is a Buffer. Returns 200 immediately,
// then processes the event asynchronously so a processing bug never costs a
// delivery (LSq retries 3× then drops forever).
export async function handleBillingWebhook(req: Request, res: Response): Promise<void> {
  const provider = getBillingProvider();

  if (!provider.verifyWebhookSignature(req.body as Buffer, req.headers)) {
    res.status(401).send('Invalid signature');
    return;
  }

  const event = provider.parseWebhookEvent(req.body as Buffer);

  // Acknowledge fast. Anything below this line runs after the 200.
  res.status(200).json({ received: true });

  if (!event) {
    console.log('[billing] Webhook received but no normalized event produced (unhandled type or bad payload)');
    return;
  }

  setImmediate(() => {
    applyNormalizedEvent(event).catch((err) => {
      console.error(`[billing] applyNormalizedEvent failed for ${event.dedupeKey}:`, err);
    });
  });
}
