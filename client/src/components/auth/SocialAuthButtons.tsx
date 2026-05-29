'use client';

import React, { useState } from 'react';
import { signIn } from '@/lib/auth-client';

type Provider = 'google' | 'microsoft' | 'apple';

const PROVIDERS: { id: Provider; label: string; icon: React.ReactNode }[] = [
  {
    id: 'google',
    label: 'Google',
    icon: (
      <svg width="18" height="18" viewBox="0 0 48 48" fill="none">
        <path fill="#4285F4" d="M44.5 20H24v8.5h11.8C34.7 33.9 30.1 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6-6C34.6 5.1 29.6 3 24 3 12.4 3 3 12.4 3 24s9.4 21 21 21c10.5 0 20-7.6 20-21 0-1.4-.1-2.7-.4-4z"/>
        <path fill="#34A853" d="M6.3 14.7l7 5.1C15.2 16.4 19.3 13 24 13c3.1 0 5.9 1.1 8.1 2.9l6-6C34.6 5.1 29.6 3 24 3c-7.9 0-14.7 4.6-17.7 11.7z"/>
        <path fill="#FBBC05" d="M24 45c5.5 0 10.5-1.9 14.4-5.1l-6.6-5.5C29.8 36.1 27 37 24 37c-6 0-10.7-3.9-11.7-9.1l-7 5.4C8 40.4 15.4 45 24 45z"/>
        <path fill="#EA4335" d="M44.5 20H24v8.5h11.8c-.8 2.6-2.5 4.7-4.8 6.1l6.6 5.5C42.1 36.5 45 31 45 24c0-1.4-.2-2.7-.5-4z"/>
      </svg>
    ),
  },
  {
    id: 'microsoft',
    label: 'Microsoft',
    icon: (
      <svg width="18" height="18" viewBox="0 0 21 21" fill="none">
        <rect x="1"  y="1"  width="9" height="9" fill="#F25022"/>
        <rect x="11" y="1"  width="9" height="9" fill="#7FBA00"/>
        <rect x="1"  y="11" width="9" height="9" fill="#00A4EF"/>
        <rect x="11" y="11" width="9" height="9" fill="#FFB900"/>
      </svg>
    ),
  },
  {
    id: 'apple',
    label: 'Apple',
    icon: (
      <svg width="18" height="18" viewBox="0 0 814 1000" fill="currentColor">
        <path d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105-57.9-155.5-127.4C46 612.8 0 510.5 0 413c0-153.4 99.5-234.6 197.3-234.6 51.7 0 94.7 33.7 127.2 33.7 30.8 0 79.6-35.9 137.8-35.9 22.1 0 113.5 1.9 168.4 98.7zM490.6 87.6C518.2 55.1 538.7 10.7 538.7 0c0-1.3-.6-2.6-.6-4-37 1.3-81.3 24.7-107.9 55.7-24.1 27.9-48.7 72.2-48.7 117.5 0 1.9.3 3.9.3 5.8 2.6.3 5.2.6 7.8.6 33.7 0 74.9-23.1 100.9-87.9v-.1z"/>
      </svg>
    ),
  },
];

const ENABLED_PROVIDERS = new Set(
  (process.env.NEXT_PUBLIC_AUTH_PROVIDERS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
);

interface SocialAuthButtonsProps {
  callbackURL?: string;
  mode?: 'sign-in' | 'sign-up';
}

export function SocialAuthButtons({ callbackURL = '/projects', mode = 'sign-in' }: SocialAuthButtonsProps) {
  const [loading, setLoading] = useState<Provider | null>(null);

  const visibleProviders = PROVIDERS.filter(({ id }) => ENABLED_PROVIDERS.has(id));
  if (visibleProviders.length === 0) return null;

  async function handleSocial(provider: Provider) {
    setLoading(provider);
    try {
      const absoluteCallback = callbackURL.startsWith('http')
        ? callbackURL
        : `${window.location.origin}${callbackURL}`;
      await signIn.social({ provider, callbackURL: absoluteCallback });
    } finally {
      setLoading(null);
    }
  }

  const verb = mode === 'sign-up' ? 'Sign up' : 'Sign in';

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {visibleProviders.map(({ id, label, icon }) => (
          <button
            key={id}
            type="button"
            disabled={!!loading}
            onClick={() => handleSocial(id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              width: '100%',
              padding: '13px 16px',
              background: '#ffffff',
              border: 'none',
              borderRadius: 10,
              color: '#1a1412',
              fontSize: 15,
              fontWeight: 500,
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading && loading !== id ? 0.5 : loading === id ? 0.7 : 1,
              transition: 'opacity 0.15s',
            }}
          >
            {loading === id ? (
              <span style={{
                width: 18,
                height: 18,
                border: '2px solid #ccc',
                borderTopColor: '#555',
                borderRadius: '50%',
                display: 'inline-block',
                animation: 'spin 0.7s linear infinite',
              }} />
            ) : icon}
            {verb} with {label}
          </button>
        ))}
      </div>

      {/* OR divider — separates social buttons from the email/password form */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.08)' }} />
        <span style={{ fontSize: 12, color: '#444', letterSpacing: '0.08em' }}>OR</span>
        <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.08)' }} />
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </>
  );
}
