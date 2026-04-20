import { Router } from 'express';
import { listCredits, getCreditById, updateCredit, deleteCredit } from '../controllers/credits.controller';

const WITH_TOKEN = (base: string, router: Router) => {
  router.get(`${base}/`, listCredits);
  router.get(`${base}/:id`, getCreditById);
  router.patch(`${base}/:id`, updateCredit);
  router.delete(`${base}/:id`, deleteCredit);
}

export default { WITH_TOKEN }


