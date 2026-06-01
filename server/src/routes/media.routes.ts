import { Router, Request, Response } from 'express';
import path from 'path';
import { memoryUpload } from '../middleware/memoryUpload';
import { uploadToR2 } from '../utils/r2Upload';
import { deleteFromR2 } from '../utils/r2Delete';
import { MediaModel } from '../models/Media.model';
import { FreeElementAssetModel } from '../models/FreeElementAsset.model';
import { generateEmbedding } from '../services/embedding.service';
import { MediaCategory } from '../constants/mediaCategory';

const router = Router();

async function uploadMedia(req: Request, res: Response): Promise<void> {
  try {
    if (!req.file) { res.status(400).json({ error: 'No file provided' }); return; }

    const ext = path.extname(req.file.originalname);
    const r2Key = `uploads/${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    const url = await uploadToR2(req.file.buffer, r2Key, req.file.mimetype);

    const isAnimation = req.file.mimetype === 'image/gif';

    const rawCategory = (req.body as any).category as string | undefined;
    const category: MediaCategory | undefined = Object.values(MediaCategory).includes(rawCategory as MediaCategory)
      ? (rawCategory as MediaCategory)
      : undefined;
    const style: string | undefined = (req.body as any).style;
    const tags: string = (req.body as any).tags ?? '';

    const inferredCategory: MediaCategory = category ?? (isAnimation ? MediaCategory.Animation : MediaCategory.Image);

    const media = await MediaModel.create({
      userId: (req as any).userId as string,
      url,
      r2Key,
      filename: req.file.originalname,
      type: isAnimation ? 'animation' : 'image',
      source: 'user_upload',
      category: inferredCategory,
      tags: tags ? tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [],
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
    });

    // Build description text and generate embedding in background — don't block the response
    const nameWithoutExt = req.file.originalname.replace(/\.[^.]+$/, '');
    const descriptionText = [nameWithoutExt, inferredCategory, tags].join(' ').trim();

    generateEmbedding(descriptionText)
      .then((embedding) =>
        FreeElementAssetModel.create({
          mediaId: media._id,
          name: media.filename,
          category: inferredCategory,
          style,
          description: descriptionText,
          jsonConfig: {
            type: isAnimation ? MediaCategory.Animation : MediaCategory.Image,
            url: media.url,
            width: 300,
            height: 200,
            fixed: false,
            animationType: isAnimation ? 'fade-in' : 'none',
            speed: 1,
            iteration: 1,
            startTime: 0,
            durationInSeconds: 5,
          },
          embedding,
        }),
      )
      .catch((e: Error) => console.error('[RAG] Failed to index asset:', e.message));

    res.status(201).json({ media });
  } catch (err) {
    console.error('uploadMedia error', err);
    res.status(500).json({ error: 'Upload failed' });
  }
}

async function listMedia(req: Request, res: Response) {
  try {
    const userId = (req as any).userId as string;
    const { source, category, type } = req.query as Record<string, string | undefined>;

    let filter: Record<string, any>;
    if (source === 'preinstalled') {
      filter = { source: 'preinstalled' };
    } else if (source === 'user_upload') {
      filter = { source: 'user_upload', userId };
    } else {
      filter = { $or: [{ source: 'preinstalled' }, { source: 'user_upload', userId }] };
    }
    if (category) filter.category = category;
    if (type) filter.type = type;

    const items = await MediaModel.find(filter).sort({ createdAt: -1 });
    res.json({ items });
  } catch (err) {
    console.error('listMedia error', err);
    res.status(500).json({ error: 'Failed to fetch media' });
  }
}

async function deleteMedia(req: Request, res: Response): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const media = await MediaModel.findById(req.params.id);
    if (!media) { res.status(404).json({ error: 'Not found' }); return; }
    if (media.source !== 'user_upload') { res.status(403).json({ error: 'Cannot delete pre-installed media' }); return; }
    if (media.userId !== userId) { res.status(403).json({ error: 'Forbidden' }); return; }

    await deleteFromR2(media.r2Key);
    await media.deleteOne();

    res.json({ success: true });
  } catch (err) {
    console.error('deleteMedia error', err);
    res.status(500).json({ error: 'Delete failed' });
  }
}

router.post('/upload', memoryUpload.single('file'), uploadMedia);
router.get('/', listMedia);
router.delete('/:id', deleteMedia);

export function WITH_TOKEN(prefix: string, parent: Router) {
  parent.use(prefix, router);
}

export default { WITH_TOKEN };
