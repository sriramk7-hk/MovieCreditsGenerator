import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { stripe } from '../lib/stripe';
import { getAuth } from '../lib/auth';
import { fromNodeHeaders } from 'better-auth/node';
import { resetUsageForNewPeriod } from '../utils/entitlements';
import { createError } from '../middleware/error.middleware';

type AuthRequest = Request & { userId: string };

function userCollection() {
  return mongoose.connection.collection('user');
}

// POST /api/billing/checkout
export async function createCheckoutSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { userId } = req as AuthRequest;
    const clientUrl = process.env.CLIENT_URL ?? 'http://localhost:3000';

    const userDoc = await userCollection().findOne({ id: userId });
    if (!userDoc) throw createError('User not found', 404);

    let stripeCustomerId = userDoc.stripeCustomerId as string | undefined;

    if (!stripeCustomerId) {
      const customer = await stripe.customers.create({
        email: userDoc.email as string,
        metadata: { userId },
      });
      stripeCustomerId = customer.id;
      await userCollection().updateOne({ id: userId }, { $set: { stripeCustomerId } });
    }

    const session = await stripe.checkout.sessions.create({
      customer: stripeCustomerId,
      mode: 'subscription',
      line_items: [{ price: process.env.STRIPE_PRO_PRICE_ID!, quantity: 1 }],
      success_url: `${clientUrl}/projects?upgraded=true`,
      cancel_url:  `${clientUrl}/projects`,
      metadata: { userId },
    });

    res.json({ success: true, data: { url: session.url } });
  } catch (error) {
    next(error);
  }
}

// POST /api/billing/portal
export async function createPortalSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { userId } = req as AuthRequest;
    const clientUrl = process.env.CLIENT_URL ?? 'http://localhost:3000';

    const userDoc = await userCollection().findOne({ id: userId });
    if (!userDoc?.stripeCustomerId) throw createError('No billing account found. Please upgrade first.', 400);

    const session = await stripe.billingPortal.sessions.create({
      customer: userDoc.stripeCustomerId as string,
      return_url: `${clientUrl}/projects`,
    });

    res.json({ success: true, data: { url: session.url } });
  } catch (error) {
    next(error);
  }
}

// POST /api/webhooks/stripe  (raw body — registered before express.json())
export async function handleWebhook(req: Request, res: Response): Promise<void> {
  const sig = req.headers['stripe-signature'] as string;
  let event: any;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET!);
  } catch (err: any) {
    res.status(400).send(`Webhook Error: ${err.message}`);
    return;
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as any;
        const userId = session.metadata?.userId;
        if (!userId) break;

        const subscription = await stripe.subscriptions.retrieve(session.subscription);
        const priceId = subscription.items.data[0]?.price.id;

        await userCollection().updateOne({ id: userId }, {
          $set: {
            plan:                 'pro',
            stripeSubscriptionId: session.subscription,
            activeStripePriceId:  priceId ?? '',
            subscriptionStatus:   'active',
          },
        });

        // Sync auth session cache via better-auth updateUser
        try {
          await getAuth().api.updateUser({
            headers: new Headers(),
            body:    { id: userId, plan: 'pro' },
          });
        } catch { /* best-effort session cache refresh */ }
        break;
      }

      case 'customer.subscription.updated': {
        const sub = event.data.object as any;
        const userDoc = await userCollection().findOne({ stripeSubscriptionId: sub.id });
        if (!userDoc) break;

        const newStatus = sub.status;
        const update: Record<string, any> = { subscriptionStatus: newStatus };

        if (newStatus === 'canceled' || newStatus === 'unpaid' || newStatus === 'past_due') {
          update.plan = 'basic';
        }

        await userCollection().updateOne({ stripeSubscriptionId: sub.id }, { $set: update });
        break;
      }

      case 'customer.subscription.deleted': {
        const sub = event.data.object as any;
        await userCollection().updateOne(
          { stripeSubscriptionId: sub.id },
          { $set: { plan: 'basic', subscriptionStatus: 'canceled', activeStripePriceId: '' } },
        );
        break;
      }

      case 'invoice.paid': {
        const invoice = event.data.object as any;
        if (!invoice.subscription) break;

        const sub = await stripe.subscriptions.retrieve(invoice.subscription) as any;
        const userId = sub.metadata?.userId
          ?? (await userCollection().findOne({ stripeSubscriptionId: sub.id }))?.id as string | undefined;

        if (!userId) break;

        const periodEnd = (sub.current_period_end as number) * 1000; // convert to ms
        await resetUsageForNewPeriod(userId as string, periodEnd);
        break;
      }

      default:
        break;
    }
  } catch (err) {
    console.error(`[webhook] Error processing ${event.type}:`, err);
  }

  res.json({ received: true });
}
