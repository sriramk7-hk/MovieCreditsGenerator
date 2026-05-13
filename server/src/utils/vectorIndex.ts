import mongoose from 'mongoose';

export async function ensureVectorIndex(): Promise<void> {
  try {
    const collection = mongoose.connection.db!.collection('freeelementassets');
    await collection.createSearchIndex({
      name: 'freeelementassets_vector_index',
      type: 'vectorSearch',
      definition: {
        fields: [
          { type: 'vector', path: 'embedding', numDimensions: 3072, similarity: 'cosine' },
          { type: 'filter', path: 'category' },
        ],
      },
    } as any);
    console.log('[VectorIndex] Atlas vector search index created');
  } catch (err: any) {
    // IndexAlreadyExists (codeName) or duplicate key (code 68) → already present, no action needed
    if (err?.codeName === 'IndexAlreadyExists' || err?.code === 68) return;
    // Any other error (e.g. local MongoDB that doesn't support $vectorSearch) → warn and continue
    console.warn('[VectorIndex] Could not create vector index (Atlas required for $vectorSearch):', err?.message);
  }
}
