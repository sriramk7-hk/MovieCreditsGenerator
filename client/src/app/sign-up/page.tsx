'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signUp } from '@/lib/auth-client';
import { sendGAEvent } from '@next/third-parties/google';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { SocialAuthButtons } from '@/components/auth/SocialAuthButtons';

export default function SignUpPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!agreed) {
      setError('Please agree to the Terms and Privacy Policy');
      return;
    }
    setError('');
    setLoading(true);
    const result = await signUp.email({ name, email, password, callbackURL: '/projects' });
    setLoading(false);
    if (result.error) {
      setError(result.error.message ?? 'Sign up failed');
    } else {
      sendGAEvent({ event: 'sign_up', method: 'email' });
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
      mode="sign-up"
      title="Create account"
      subtitle="Join CineQList · 10 free renders, no card."
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <SocialAuthButtons mode="sign-up" callbackURL="/projects" />

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label style={{ fontSize: 13, color: '#777', display: 'block', marginBottom: 7 }}>
              Name
            </label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              required
              placeholder="Your name"
              style={inputStyle}
            />
          </div>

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
              minLength={8}
              style={inputStyle}
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={agreed}
              onChange={e => setAgreed(e.target.checked)}
              style={{ width: 16, height: 16, accentColor: '#c9a227', cursor: 'pointer', flexShrink: 0 }}
            />
            <span style={{ fontSize: 13, color: '#777' }}>
              I agree to the{' '}
              <a href="/terms" style={{ color: '#c9a227', textDecoration: 'none' }}>Terms</a>
              {' '}and{' '}
              <a href="/privacy" style={{ color: '#c9a227', textDecoration: 'none' }}>Privacy Policy</a>.
            </span>
          </label>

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
            {loading ? 'Creating account…' : 'Create Account'}
          </button>
        </form>

        <p style={{ textAlign: 'center', marginTop: 4, fontSize: 13, color: '#555' }}>
          Already have an account?{' '}
          <a href="/sign-in" style={{ color: '#c9a227', textDecoration: 'none', fontWeight: 600 }}>
            Sign in
          </a>
        </p>
      </div>
    </AuthLayout>
  );
}
