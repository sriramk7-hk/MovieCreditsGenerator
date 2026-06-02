import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import mongoose from 'mongoose';
import { sendPasswordResetEmail } from './email';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _auth: any = null;

export function initAuth(): void {
  _auth = betterAuth({
    secret: process.env.BETTER_AUTH_SECRET ?? 'dev-secret-change-in-production',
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
        plan: {
          type: 'string',
          defaultValue: 'free',
          input: false,
        },
        stripeCustomerId: {
          type: 'string',
          required: false,
          input: false,
        },
        stripeSubscriptionId: {
          type: 'string',
          required: false,
          input: false,
        },
        activeStripePriceId: {
          type: 'string',
          required: false,
          input: false,
        },
        subscriptionStatus: {
          type: 'string',
          defaultValue: 'trialing',
          input: false,
        },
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
        currentPeriodEnd: {
          type: 'number',
          required: false,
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
