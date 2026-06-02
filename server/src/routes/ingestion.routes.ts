import { Router } from 'express';
import { upload } from '../utils/upload';
import { memoryUpload } from '../middleware/memoryUpload';
import { uploadFile, uploadReference, loadMockCredits, chatTemplate, runConsistencyCheck, getParseResult, confirmIngest } from '../controllers/ingestion.controller';
import { trackParseUpload } from '../middleware/metrics.middleware';

const WITH_TOKEN = (base: string, router: Router) => {
  router.post(`${base}/upload`, upload.single('file'), trackParseUpload, uploadFile);
  router.post(`${base}/upload-reference`, memoryUpload.single('file'), uploadReference);
  router.post(`${base}/mock`, loadMockCredits);
  router.get(`${base}/parse-result/:jobId`, getParseResult);
  router.post(`${base}/confirm`, confirmIngest);
  router.post(`${base}/chat`, chatTemplate);
  router.post(`${base}/consistency-check/:creditId`, runConsistencyCheck);
};

export default { WITH_TOKEN };
