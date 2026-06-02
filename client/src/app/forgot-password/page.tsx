'use client';

import React, { useState } from 'react';
import { authClient } from '@/lib/auth-client';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { AuthFormField } from '@/components/auth/AuthFormField';
import { AuthSubmitButton } from '@/components/auth/AuthSubmitButton';
import { AuthSuccessMessage } from '@/components/auth/AuthSuccessMessage';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const result = await authClient.requestPasswordReset({
      email,
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (result.error) {
      setError(result.error.message ?? 'Failed to send reset link');
    } else {
      setSent(true);
    }
  }

  return (
    <AuthLayout
      mode="forgot-password"
      title="Forgot password?"
      subtitle="Enter your email and we'll send a reset link."
    >
      {sent ? (
        <AuthSuccessMessage
          title="Check your email"
          message={`We sent a password reset link to ${email}. The link expires in 1 hour.`}
          linkHref="/sign-in"
          linkLabel="Back to sign in"
        />
      ) : (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <AuthFormField
            label="Email"
            type="email"
            value={email}
            onChange={setEmail}
            placeholder="you@example.com"
            required
            autoComplete="email"
          />

          {error && (
            <p style={{ fontSize: 13, color: '#f87171', margin: 0 }}>{error}</p>
          )}

          <AuthSubmitButton loading={loading} label="Send reset link" loadingLabel="Sending…" />

          <p style={{ textAlign: 'center', marginTop: 4, fontSize: 13, color: '#555' }}>
            <a href="/sign-in" style={{ color: '#c9a227', textDecoration: 'none', fontWeight: 600 }}>
              Back to sign in
            </a>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}
