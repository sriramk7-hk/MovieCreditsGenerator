import { Router } from 'express';
import {
  createCheckoutSession,
  createPortalSession,
  getSubscription,
} from '../controllers/billing.controller';

// Authenticated billing routes. The webhook lives OUTSIDE this router because
// it needs the raw body parser and must not be behind auth middleware.
const WITH_TOKEN = (prefix: string, router: Router): void => {
  router.post(`${prefix}/checkout`, createCheckoutSession);
  router.post(`${prefix}/portal`, createPortalSession);
  router.get(`${prefix}/subscription`, getSubscription);
};

export default { WITH_TOKEN };
