import mongoose from 'mongoose';

export interface UserUsage {
  rendersUsed: number;
  renderMinutesUsed: number;
  aiCreditsUsed: number;
  storageUsedGb: number;
  currentPeriodEnd?: number;
}

function userCollection() {
  return mongoose.connection.collection('user');
}

// better-auth MongoDB adapter stores users with _id: ObjectId(userId)
function userFilter(userId: string) {
  return { _id: new mongoose.Types.ObjectId(userId) };
}

export async function getUserUsage(userId: string): Promise<UserUsage> {
  const doc = await userCollection().findOne(userFilter(userId), {
    projection: { rendersUsed: 1, renderMinutesUsed: 1, aiCreditsUsed: 1, storageUsedGb: 1, currentPeriodEnd: 1 },
  });
  return {
    rendersUsed:       (doc?.rendersUsed as number)       ?? 0,
    renderMinutesUsed: (doc?.renderMinutesUsed as number) ?? 0,
    aiCreditsUsed:     (doc?.aiCreditsUsed as number)     ?? 0,
    storageUsedGb:     (doc?.storageUsedGb as number)     ?? 0,
    currentPeriodEnd:  doc?.currentPeriodEnd as number | undefined,
  };
}

export async function incrementUsage(
  userId: string,
  field: 'rendersUsed' | 'renderMinutesUsed' | 'aiCreditsUsed',
  amount: number,
): Promise<void> {
  const result = await userCollection().updateOne(userFilter(userId), { $inc: { [field]: amount } });
  if (result.matchedCount === 0) {
    console.error(`[entitlements] incrementUsage: no user found with _id=${userId}`);
  }
}

// Positive deltaGb adds storage; negative subtracts (on delete).
export async function updateStorageUsed(userId: string, deltaGb: number): Promise<void> {
  const result = await userCollection().updateOne(userFilter(userId), { $inc: { storageUsedGb: deltaGb } });
  if (result.matchedCount === 0) {
    console.error(`[entitlements] updateStorageUsed: no user found with _id=${userId}`);
  }
}

// Full recount from all render records — call after deletions for accuracy.
export async function recalculateStorageUsed(userId: string): Promise<number> {
  const projects = await mongoose.connection.collection('projects').find({ userId }).toArray();
  let total = 0;
  for (const project of projects) {
    const videos = (project.videos as any[]) ?? [];
    for (const video of videos) {
      const renders = (video.renders as any[]) ?? [];
      for (const render of renders) {
        total += (render.fileSizeGb as number) ?? 0;
      }
    }
  }
  await userCollection().updateOne(userFilter(userId), { $set: { storageUsedGb: total } });
  return total;
}

export async function resetUsageForNewPeriod(
  userId: string,
  currentPeriodEnd: number,
): Promise<void> {
  // storageUsedGb is cumulative — NOT reset monthly
  await userCollection().updateOne(
    userFilter(userId),
    { $set: { rendersUsed: 0, renderMinutesUsed: 0, aiCreditsUsed: 0, currentPeriodEnd } },
  );
}
