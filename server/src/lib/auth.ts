import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import mongoose from 'mongoose';
import { sendPasswordResetEmail } from './email';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _auth: any = null;

export function initAuth(): void {
  _auth = betterAuth({
    secret: (() => {
      if (!process.env.BETTER_AUTH_SECRET) throw new Error('BETTER_AUTH_SECRET env var must be set');
      return process.env.BETTER_AUTH_SECRET;
    })(),
    baseURL: process.env.BETTER_AUTH_REDIRECT ?? `http://localhost:${process.env.SERVER_PORT ?? 5000}`,
    trustedOrigins: [process.env.CLIENT_URL ?? 'http://localhost:3000'],
    database: mongodbAdapter(mongoose.connection.db!),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      sendResetPassword: async ({ user, url }: { user: { email: string }; url: string }) => {
        await sendPasswordResetEmail(user.email, url);
      },
    },
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ['google', 'microsoft', 'apple'],
      },
    },
    socialProviders: {
      ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
        ? { google: { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET } }
        : {}),
      ...(process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET
        ? { microsoft: { clientId: process.env.MICROSOFT_CLIENT_ID, clientSecret: process.env.MICROSOFT_CLIENT_SECRET, tenantId: process.env.MICROSOFT_TENANT_ID ?? 'common' } }
        : {}),
      ...(process.env.APPLE_CLIENT_ID && process.env.APPLE_CLIENT_SECRET
        ? { apple: { clientId: process.env.APPLE_CLIENT_ID, clientSecret: process.env.APPLE_CLIENT_SECRET } }
        : {}),
    },
    user: {
      additionalFields: {
        // ── Plan tier ────────────────────────────────────────────────────
        plan: {
          type: 'string',
          defaultValue: 'free',
          input: false,
        },

        // ── Provider-agnostic subscription state ─────────────────────────
        // billingProvider identifies which provider owns the subscription
        // (e.g. 'dodo'). The *Id fields are opaque strings from that
        // provider; do not parse them.
        billingProvider: {
          type: 'string',
          required: false,
          input: false,
        },
        billingCustomerId: {
          type: 'string',
          required: false,
          input: false,
        },
        billingSubscriptionId: {
          type: 'string',
          required: false,
          input: false,
        },
        activeVariantId: {
          type: 'string',
          required: false,
          input: false,
        },
        subscriptionStatus: {
          type: 'string',
          defaultValue: 'active',
          input: false,
        },
        // ms epoch — next renewal
        currentPeriodEnd: {
          type: 'number',
          required: false,
          input: false,
        },
        // ms epoch — end of grace period after cancellation. Access remains
        // granted until this timestamp even though status is 'cancelled'.
        subscriptionEndsAt: {
          type: 'number',
          required: false,
          input: false,
        },
        // ms epoch — end of free trial
        trialEndsAt: {
          type: 'number',
          required: false,
          input: false,
        },
        // ms epoch — updated_at of the last webhook event we applied. Used
        // for monotonic ordering so a late event can't clobber newer state.
        billingUpdatedAt: {
          type: 'number',
          required: false,
          input: false,
        },
        // true when the most recent webhook came from the provider's test
        // mode. Surfaces a TEST MODE badge in the UI so devs don't mistake
        // test purchases for real ones.
        billingTestMode: {
          type: 'boolean',
          required: false,
          input: false,
        },

        // ── Usage counters (reset monthly except storage) ────────────────
        rendersUsed: {
          type: 'number',
          defaultValue: 0,
          input: false,
        },
        renderMinutesUsed: {
          type: 'number',
          defaultValue: 0,
          input: false,
        },
        aiCreditsUsed: {
          type: 'number',
          defaultValue: 0,
          input: false,
        },
        storageUsedGb: {
          type: 'number',
          defaultValue: 0,
          input: false,
        },
      },
    },
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getAuth(): any {
  if (!_auth) throw new Error('Auth not initialized — call initAuth() after DB connects');
  return _auth;
}
