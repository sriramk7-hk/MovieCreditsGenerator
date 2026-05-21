import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import mongoose from 'mongoose';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _auth: any = null;

export function initAuth(): void {
  _auth = betterAuth({
    secret: process.env.BETTER_AUTH_SECRET ?? 'dev-secret-change-in-production',
    baseURL: process.env.SERVER_URL ?? `http://localhost:${process.env.SERVER_PORT ?? 5000}`,
    trustedOrigins: [process.env.CLIENT_URL ?? 'http://localhost:3000'],
    database: mongodbAdapter(mongoose.connection.db!),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
    },
    ...(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? {
          socialProviders: {
            google: {
              clientId: process.env.GOOGLE_CLIENT_ID,
              clientSecret: process.env.GOOGLE_CLIENT_SECRET,
            },
          },
        }
      : {}),
    user: {
      additionalFields: {
        plan: {
          type: 'string',
          defaultValue: 'basic',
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
