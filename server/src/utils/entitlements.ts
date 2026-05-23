import mongoose from 'mongoose';

export interface UserUsage {
  rendersUsed: number;
  renderMinutesUsed: number;
  aiCreditsUsed: number;
  currentPeriodEnd?: number;
}

// better-auth MongoDB adapter stores users with field `id` (string), not `_id`
function userCollection() {
  return mongoose.connection.collection('user');
}

export async function getUserUsage(userId: string): Promise<UserUsage> {
  const doc = await userCollection().findOne({ id: userId }, {
    projection: { rendersUsed: 1, renderMinutesUsed: 1, aiCreditsUsed: 1, currentPeriodEnd: 1 },
  });
  return {
    rendersUsed:       (doc?.rendersUsed as number)       ?? 0,
    renderMinutesUsed: (doc?.renderMinutesUsed as number) ?? 0,
    aiCreditsUsed:     (doc?.aiCreditsUsed as number)     ?? 0,
    currentPeriodEnd:  doc?.currentPeriodEnd as number | undefined,
  };
}

export async function incrementUsage(
  userId: string,
  field: 'rendersUsed' | 'renderMinutesUsed' | 'aiCreditsUsed',
  amount: number,
): Promise<void> {
  await userCollection().updateOne({ id: userId }, { $inc: { [field]: amount } });
}

export async function resetUsageForNewPeriod(
  userId: string,
  currentPeriodEnd: number,
): Promise<void> {
  await userCollection().updateOne(
    { id: userId },
    { $set: { rendersUsed: 0, renderMinutesUsed: 0, aiCreditsUsed: 0, currentPeriodEnd } },
  );
}
