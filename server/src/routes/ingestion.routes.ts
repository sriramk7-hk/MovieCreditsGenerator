import { Router } from 'express';
import { upload } from '../utils/upload';
import { uploadFile, loadMockCredits, chatTemplate, runConsistencyCheck } from '../controllers/ingestion.controller';



const WITH_TOKEN = (base: string, router: Router) => {
  router.post(`${base}/upload`, upload.single('file'), uploadFile);
  router.post(`${base}/mock`, loadMockCredits);
  router.post(`${base}/chat`, chatTemplate);
  router.post(`${base}/consisten cy-check/:creditId`, runConsistencyCheck);
}

export default { WITH_TOKEN }
