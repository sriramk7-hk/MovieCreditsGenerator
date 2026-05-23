import { Router } from 'express';
import { createCheckoutSession, createPortalSession } from '../controllers/billing.controller';

const WITH_TOKEN = (prefix: string, router: Router): void => {
  router.post(`${prefix}/checkout`, createCheckoutSession);
  router.post(`${prefix}/portal`, createPortalSession);
};

export default { WITH_TOKEN };
