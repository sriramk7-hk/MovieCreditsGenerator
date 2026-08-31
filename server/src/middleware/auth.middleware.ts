import { Request, Response, NextFunction } from 'express';
import { fromNodeHeaders } from 'better-auth/node';
import { getAuth } from '../lib/auth';
import { PLANS } from '../types/app.types';

export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const session = await getAuth().api.getSession({
      headers: fromNodeHeaders(req.headers),
    });

    if (!session?.user) {
      res.status(401).json({ success: false, error: { message: 'Unauthorized' } });
      return;
    }

    (req as any).userId = session.user.id;
    (req as any).email = (session.user as any).email ?? '';
    (req as any).plan = ((session.user as any).plan as PLANS) ?? 'free';
    next();
  } catch {
    res.status(401).json({ success: false, error: { message: 'Unauthorized' } });
  }
}
