'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from '@/lib/auth-client';
import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';

export default function SignInPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const result = await signIn.email({ email, password, callbackURL: '/projects' });
    setLoading(false);
    if (result.error) {
      setError(result.error.message ?? 'Sign in failed');
    } else {
      router.push('/projects');
    }
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '12px 16px', boxSizing: 'border-box',
    background: '#fef9e7', border: 'none',
    borderRadius: 10, color: '#1a1412', fontSize: 15,
    outline: 'none',
  };

  return (
    <main style={{ minHeight: '100vh', background: '#0d0d0f', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
      <div style={{ position: 'absolute', top: 20, right: 24, fontSize: 12, color: '#555', letterSpacing: '0.08em', display: 'flex', gap: 8, alignItems: 'center' }}>
        <span>AUTH</span>
        <span style={{ opacity: 0.5 }}>•</span>
        <span>SIGN IN</span>
      </div>

      <div style={{
        width: '100%', maxWidth: 520, padding: '48px 48px',
        background: '#18182a', border: '1px solid rgba(255,255,255,0.06)',
        borderRadius: 24, boxShadow: '0 8px 40px rgba(0,0,0,0.5)',
      }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/crewlist-logo.png" alt="" width={64} height={64} style={{ display: 'block', margin: '0 auto 10px', objectFit: 'contain' }} />
          <div style={{ fontSize: 20, marginBottom: 16, letterSpacing: '0.01em' }}>
            <span style={{ color: '#ffffff', fontWeight: 400 }}>Crew</span>
            <span style={{ color: '#c9a227', fontStyle: 'italic', fontWeight: 400 }}>List</span>
          </div>
          <h1 style={{ fontSize: 32, fontWeight: 700, color: '#ffffff', margin: 0 }}>Welcome back</h1>
          <p style={{ fontSize: 14, color: '#888', margin: '8px 0 0' }}>Sign in to CrewList</p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div>
            <label style={{ fontSize: 13, color: '#888', display: 'block', marginBottom: 8 }}>
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              placeholder="you@example.com"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={{ fontSize: 13, color: '#888', display: 'block', marginBottom: 8 }}>
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              placeholder="••••••••"
              style={inputStyle}
            />
          </div>

          {error && (
            <p style={{ fontSize: 13, color: '#f87171', margin: 0 }}>{error}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              padding: '14px 0', marginTop: 4,
              background: 'linear-gradient(135deg, #c9a227, #a8841e)',
              color: '#1a1412', border: 'none', borderRadius: 10,
              fontSize: 15, fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <div style={{ marginTop: 20 }}>
          <SocialAuthButtons callbackURL="/projects" />
        </div>

        <p style={{ textAlign: 'center', marginTop: 28, fontSize: 13, color: '#666' }}>
          Don&apos;t have an account?{' '}
          <a href="/sign-up" style={{ color: '#c9a227', textDecoration: 'none', fontWeight: 600 }}>
            Sign up
          </a>
        </p>
      </div>
    </main>
  );
}
