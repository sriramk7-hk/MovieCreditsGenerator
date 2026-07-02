import { Router } from 'express';
import { generateScene, refineScene } from '../controllers/aiScene.controller';

const WITH_TOKEN = (basePath: string, router: Router) => {
  router.post(`${basePath}/generate`, generateScene);
  router.post(`${basePath}/refine`, refineScene);
};

export default { WITH_TOKEN };
