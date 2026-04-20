import { Request, Response, NextFunction } from 'express';
import { PLANS } from '../../../shared/types/app.types';
import { PRODUCITON } from '../constants/constants';

/**
 * Lightweight dev-mode auth middleware.
 * In production, replace with full JWT verification.
 */
export function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // In dev mode: inject a default userId so all routes work without auth headers
  if (process.env.NODE_ENV !== PRODUCITON) {
    (req as Request & { userId: string; plan: PLANS }).userId = 'dev-user-001';
    (req as Request & { userId: string; plan: PLANS }).plan = 'pro';
    return next();
  }

  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ success: false, error: { message: 'Unauthorized' } });
    return;
  }

  // TODO: Verify JWT and extract userId & plan
  // const token = authHeader.split(' ')[1];
  // const decoded = jwt.verify(token, process.env.JWT_SECRET!);
  next();
}
