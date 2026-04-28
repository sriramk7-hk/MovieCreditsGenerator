import { Router } from 'express';
import { startRender, previewLayout } from '../controllers/render.controller';

const WITH_TOKEN = (base: string, router: Router) => {
    router.post(`${base}/start`, startRender);
    router.get(`${base}/layout/:projectId/:videoId`, previewLayout);
}

export default { WITH_TOKEN }