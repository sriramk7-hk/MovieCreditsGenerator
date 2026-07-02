import { GoogleGenAI } from '@google/genai';
import { FreeElementAssetModel, FreeElementAssetDocument } from '../models/FreeElementAsset.model';
import { ReferenceProjectModel, ReferenceProjectDocument } from '../models/ReferenceProject.model';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  return new GoogleGenAI({ apiKey });
}

export async function generateEmbedding(text: string): Promise<number[]> {
  const ai = getClient();
  const response = await ai.models.embedContent({
    model: 'gemini-embedding-001',
    contents: text,
    config: { taskType: 'SEMANTIC_SIMILARITY' },
  });
  return response.embeddings![0].values!;
}

export async function embedReferenceProject(text: string): Promise<number[]> {
  return generateEmbedding(text);
}

export async function retrieveReferenceBlueprints(
  prompt: string,
  genreFilter?: string,
  limit = 3,
): Promise<ReferenceProjectDocument[]> {
  const queryVector = await generateEmbedding(prompt);

  const pipeline: any[] = [
    {
      $vectorSearch: {
        index: 'referenceprojects_vector_index',
        path: 'embedding',
        queryVector,
        numCandidates: 50,
        limit,
        ...(genreFilter && { filter: { genre: genreFilter } }),
      },
    },
    { $project: { embedding: 0, score: { $meta: 'vectorSearchScore' } } },
  ];

  try {
    return await ReferenceProjectModel.aggregate(pipeline);
  } catch {
    // $vectorSearch requires Atlas — fall back to genre filter for local dev
    const filter: Record<string, any> = {};
    if (genreFilter) filter.genre = genreFilter;
    return ReferenceProjectModel.find(filter).limit(limit).lean() as any;
  }
}

export async function retrieveAISceneReferences(
  prompt: string,
  limit = 2,
): Promise<ReferenceProjectDocument[]> {
  const queryVector = await generateEmbedding(prompt);

  const pipeline: any[] = [
    {
      $vectorSearch: {
        index: 'referenceprojects_vector_index',
        path: 'embedding',
        queryVector,
        numCandidates: 50,
        limit,
        filter: { referenceType: 'ai-scene' },
      },
    },
    { $project: { embedding: 0, score: { $meta: 'vectorSearchScore' } } },
  ];

  try {
    return await ReferenceProjectModel.aggregate(pipeline);
  } catch {
    // $vectorSearch requires Atlas — fall back to simple filter for local dev
    return ReferenceProjectModel.find({ referenceType: 'ai-scene' }).limit(limit).lean() as any;
  }
}

export async function retrieveAssets(
  prompt: string,
  categoryFilter?: string,
  limit = 5,
): Promise<FreeElementAssetDocument[]> {
  const queryVector = await generateEmbedding(prompt);

  const pipeline: any[] = [
    {
      $vectorSearch: {
        index: 'freeelementassets_vector_index',
        path: 'embedding',
        queryVector,
        numCandidates: 100,
        limit,
        ...(categoryFilter && { filter: { category: categoryFilter } }),
      },
    },
    { $project: { embedding: 0, score: { $meta: 'vectorSearchScore' } } },
  ];

  try {
    return await FreeElementAssetModel.aggregate(pipeline);
  } catch {
    // $vectorSearch requires Atlas — fall back to category filter for local dev
    const filter: Record<string, any> = {};
    if (categoryFilter) filter.category = categoryFilter;
    return FreeElementAssetModel.find(filter).limit(limit).lean() as any;
  }
}
