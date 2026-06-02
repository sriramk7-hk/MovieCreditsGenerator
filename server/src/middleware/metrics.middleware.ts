import path from 'path';
import { Request, Response, NextFunction } from 'express';
import promBundle from 'express-prom-bundle';
import { registry, aiParseRequestsTotal, renderJobsTotal, METRICS_ENABLED } from '../lib/metrics';

type AuthRequest = Request & { plan: 'free' | 'basic' | 'pro' };

const noop = (_req: Request, _res: Response, next: NextFunction) => next();

export const httpMetricsMiddleware = METRICS_ENABLED
  ? promBundle({
      includeMethod: true,
      includePath: true,
      includeStatusCode: true,
      promRegistry: registry,
      normalizePath: [[/\/[0-9a-f]{24}/gi, '/:id']],
    })
  : noop;

export async function metricsEndpoint(_req: Request, res: Response): Promise<void> {
  if (!METRICS_ENABLED) { res.status(404).end(); return; }
  res.set('Content-Type', registry.contentType);
  res.end(await registry.metrics());
}

// Mount AFTER upload.single('file'), BEFORE controller — reads multer result
export function trackParseUpload(req: Request, res: Response, next: NextFunction): void {
  if (!METRICS_ENABLED) { next(); return; }

  const ext = req.file ? path.extname(req.file.originalname).toLowerCase() : '';
  const fileType = ext === '.pdf' ? 'pdf' : ext === '.csv' ? 'csv' : ext ? 'excel' : 'unknown';

  res.on('finish', () => {
    const status = res.statusCode < 400 ? 'success' : 'error';
    aiParseRequestsTotal.inc({ status, file_type: fileType });
  });
  next();
}

// Mount BEFORE startRender controller — auth middleware has already run at router level
export function trackRenderStart(req: Request, res: Response, next: NextFunction): void {
  if (!METRICS_ENABLED) { next(); return; }

  const { codec = 'h264' } = req.body as { codec?: string };
  const plan = (req as AuthRequest).plan ?? 'unknown';

  res.on('finish', () => {
    const status = res.statusCode < 400 ? 'success' : 'error';
    renderJobsTotal.inc({ status, plan, codec });
  });
  next();
}
