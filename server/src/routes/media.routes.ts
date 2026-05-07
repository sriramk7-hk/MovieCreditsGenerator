import { Router, Request, Response } from 'express';
import path from 'path';
import { memoryUpload } from '../middleware/memoryUpload';
import { uploadToR2 } from '../utils/r2Upload';
import { deleteFromR2 } from '../utils/r2Delete';
import { MediaModel } from '../models/Media.model';

const router = Router();

async function uploadMedia(req: Request, res: Response) {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file provided' });

    const ext = path.extname(req.file.originalname);
    const r2Key = `uploads/${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
    const url = await uploadToR2(req.file.buffer, r2Key, req.file.mimetype);

    const isAnimation = req.file.mimetype === 'image/gif';

    const media = await MediaModel.create({
      url,
      r2Key,
      filename: req.file.originalname,
      type: isAnimation ? 'animation' : 'image',
      source: 'user_upload',
      mimeType: req.file.mimetype,
      fileSize: req.file.size,
    });

    res.status(201).json({ media });
  } catch (err) {
    console.error('uploadMedia error', err);
    res.status(500).json({ error: 'Upload failed' });
  }
}

async function listMedia(req: Request, res: Response) {
  try {
    const { source, category, type } = req.query as Record<string, string | undefined>;
    const filter: Record<string, string> = {};
    if (source) filter.source = source;
    if (category) filter.category = category;
    if (type) filter.type = type;

    const items = await MediaModel.find(filter).sort({ createdAt: -1 });
    res.json({ items });
  } catch (err) {
    console.error('listMedia error', err);
    res.status(500).json({ error: 'Failed to fetch media' });
  }
}

async function deleteMedia(req: Request, res: Response) {
  try {
    const media = await MediaModel.findById(req.params.id);
    if (!media) return res.status(404).json({ error: 'Not found' });
    if (media.source !== 'user_upload') return res.status(403).json({ error: 'Cannot delete pre-installed media' });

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
