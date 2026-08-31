import { Request, Response, NextFunction } from 'express';

const DEVELOPER_EMAILS: Set<string> = new Set(
  (process.env.DEVELOPER_EMAILS ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
);

if (DEVELOPER_EMAILS.size === 0) {
  console.warn(
    '[developerMiddleware] DEVELOPER_EMAILS is unset — all developer-gated endpoints will return 403.',
  );
}

export function isDeveloperEmail(email: string | undefined | null): boolean {
  if (!email) return false;
  return DEVELOPER_EMAILS.has(email.toLowerCase());
}

export function developerMiddleware(req: Request, res: Response, next: NextFunction): void {
  const email = ((req as any).email as string | undefined) ?? '';
  if (!isDeveloperEmail(email)) {
    res.status(403).json({
      success: false,
      error: { message: 'Developer access required for this endpoint.' },
    });
    return;
  }
  next();
}
