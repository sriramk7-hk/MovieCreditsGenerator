import { Router } from 'express';
import { startRender, previewLayout, deleteRender, updateRenderLabel, getRenderProgress } from '../controllers/render.controller';
import { trackRenderStart } from '../middleware/metrics.middleware';

const WITH_TOKEN = (base: string, router: Router) => {
    router.post(`${base}/start`, trackRenderStart, startRender);
    router.get(`${base}/layout/:projectId/:videoId`, previewLayout);
    router.get(`${base}/progress/:jobId`, getRenderProgress);
    router.patch(`${base}/:projectId/:videoId/:renderId`, updateRenderLabel);
    router.delete(`${base}/:projectId/:videoId/:renderId`, deleteRender);
}

export default { WITH_TOKEN }