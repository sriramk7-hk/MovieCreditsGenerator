'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from '@/lib/auth-client';
import { AuthLayout } from '@/components/auth/AuthLayout';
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
    <AuthLayout
      mode="sign-in"
      title="Welcome back"
      subtitle="Sign in to pick up where you left off."
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <SocialAuthButtons mode="sign-in" callbackURL="/projects" />

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ fontSize: 13, color: '#777', display: 'block', marginBottom: 7 }}>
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
            <label style={{ fontSize: 13, color: '#777', display: 'block', marginBottom: 7 }}>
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
            <div style={{ textAlign: 'right', marginTop: 6 }}>
              <a href="/forgot-password" style={{ fontSize: 13, color: '#c9a227', textDecoration: 'none' }}>
                Forgot password?
              </a>
            </div>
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

        <p style={{ textAlign: 'center', marginTop: 4, fontSize: 13, color: '#555' }}>
          Don&apos;t have an account?{' '}
          <a href="/sign-up" style={{ color: '#c9a227', textDecoration: 'none', fontWeight: 600 }}>
            Sign up
          </a>
        </p>
      </div>
    </AuthLayout>
  );
}
