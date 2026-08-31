'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';

let cached: boolean | undefined;
let inflight: Promise<boolean> | null = null;

async function fetchDeveloperStatus(): Promise<boolean> {
  if (cached !== undefined) return cached;
  if (inflight) return inflight;
  inflight = api.projects
    .developerStatus()
    .then((r) => {
      cached = Boolean(r?.isDeveloper);
      // eslint-disable-next-line no-console
      console.log('[useIsDeveloper] status =', cached, 'raw =', r);
      return cached;
    })
    .catch((err) => {
      cached = false;
      // eslint-disable-next-line no-console
      console.warn('[useIsDeveloper] fetch failed:', err?.message ?? err);
      return false;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export function useIsDeveloper(): boolean | undefined {
  const [isDev, setIsDev] = useState<boolean | undefined>(cached);

  useEffect(() => {
    if (cached !== undefined) {
      setIsDev(cached);
      return;
    }
    let cancelled = false;
    fetchDeveloperStatus().then((v) => {
      if (!cancelled) setIsDev(v);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return isDev;
}
