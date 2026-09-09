'use client';

import React from 'react';
import { CheckCircle2, Loader2, AlertCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { getPlanConfig } from '@shared/config/plans.config';

// Post-checkout polling banner. Shown when the user lands on /projects with
// ?upgraded=true after Lemon Squeezy redirects back from hosted checkout.
//
// The subscription usually appears within 1–2s via the webhook, but not
// always. We poll briefly rather than showing "you're on the free plan" to
// someone who just paid (which invites them to pay twice).
//
// Bounded retries: ~20 seconds total. On success the banner flips to a
// confirmation and calls onDone (which strips ?upgraded=true from the URL).

const POLL_INTERVAL_MS = 1500;
const MAX_ATTEMPTS = 14; // ~21s

interface Props {
  onDone: () => void;
}

type State =
  | { kind: 'polling'; attempt: number }
  | { kind: 'confirmed'; plan: string; testMode: boolean }
  | { kind: 'timeout' }
  | { kind: 'error'; message: string };

export function UpgradeConfirmationBanner({ onDone }: Props) {
  const [state, setState] = React.useState<State>({ kind: 'polling', attempt: 0 });

  React.useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;

    async function tick(attempt: number) {
      if (cancelled) return;
      try {
        const sub = await api.billing.getSubscription();
        if (cancelled) return;
        if (sub.plan && sub.plan !== 'free') {
          setState({ kind: 'confirmed', plan: sub.plan, testMode: sub.testMode === true });
          return;
        }
        if (attempt >= MAX_ATTEMPTS) {
          setState({ kind: 'timeout' });
          return;
        }
        setState({ kind: 'polling', attempt: attempt + 1 });
        timer = setTimeout(() => tick(attempt + 1), POLL_INTERVAL_MS);
      } catch (err) {
        if (cancelled) return;
        setState({ kind: 'error', message: err instanceof Error ? err.message : 'Could not confirm upgrade.' });
      }
    }

    tick(0);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  const dismiss = () => onDone();

  const base: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    padding: '12px 16px',
    marginBottom: 24,
    borderRadius: 'var(--r-md)',
    border: '1px solid var(--border-default)',
    background: 'var(--bg-elevated)',
    fontSize: 14,
  };

  if (state.kind === 'polling') {
    return (
      <div style={base}>
        <Loader2 className="size-4 animate-spin" style={{ color: 'var(--gold-30)' }} />
        <span style={{ color: 'var(--text-primary)' }}>Confirming your upgrade…</span>
        <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>({state.attempt}/{MAX_ATTEMPTS})</span>
      </div>
    );
  }

  if (state.kind === 'confirmed') {
    const planName = getPlanConfig(state.plan).planName;
    return (
      <div style={{ ...base, borderColor: 'var(--gold-40)' }}>
        <CheckCircle2 className="size-4" style={{ color: 'var(--gold-30)' }} />
        <span style={{ color: 'var(--text-primary)', flex: 1 }}>
          You're on the <strong>{planName}</strong> plan. Welcome!
        </span>
        {state.testMode && (
          <span
            className="text-[10px] font-bold tracking-widest px-2 py-0.5 rounded-full border"
            style={{ color: '#f59e0b', borderColor: '#f59e0b', background: 'rgba(245, 158, 11, 0.08)' }}
          >
            TEST MODE
          </span>
        )}
        <button
          onClick={dismiss}
          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 12 }}
        >
          Dismiss
        </button>
      </div>
    );
  }

  if (state.kind === 'timeout') {
    return (
      <div style={base}>
        <AlertCircle className="size-4" style={{ color: 'var(--text-muted)' }} />
        <span style={{ color: 'var(--text-primary)', flex: 1 }}>
          Payment received — your plan will update shortly. Refresh in a minute if it hasn't.
        </span>
        <button
          onClick={dismiss}
          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 12 }}
        >
          Dismiss
        </button>
      </div>
    );
  }

  return (
    <div style={{ ...base, borderColor: 'var(--error)' }}>
      <AlertCircle className="size-4" style={{ color: 'var(--error)' }} />
      <span style={{ color: 'var(--text-primary)', flex: 1 }}>{state.message}</span>
      <button
        onClick={dismiss}
        style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 12 }}
      >
        Dismiss
      </button>
    </div>
  );
}
