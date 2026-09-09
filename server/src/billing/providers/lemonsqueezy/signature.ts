import crypto from 'crypto';

// Lemon Squeezy webhooks are signed with HMAC-SHA256 over the raw request body.
// The signature arrives as a lowercase hex string in the X-Signature header.
//
// Two easy ways to get 500s here — both burn provider retries:
//   1. Missing header → timingSafeEqual gets an empty buffer → RangeError.
//   2. Body was JSON-parsed → whitespace/key-order changed → hash never matches.
// Guard on length before the constant-time compare, and always keep this route
// on express.raw() so req.body is a Buffer.

export function verifyLemonSqueezySignature(
  rawBody: Buffer,
  headers: Record<string, string | string[] | undefined>,
): boolean {
  const secret = process.env.LEMONSQUEEZY_WEBHOOK_SECRET;
  if (!secret) {
    console.error('[lemonsqueezy] LEMONSQUEEZY_WEBHOOK_SECRET is not set');
    return false;
  }

  const header = headers['x-signature'];
  const provided = Array.isArray(header) ? header[0] : header;
  if (!provided) return false;

  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

  // Length guard — timingSafeEqual throws RangeError on mismatched lengths.
  if (expected.length !== provided.length) return false;

  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
  } catch {
    return false;
  }
}
