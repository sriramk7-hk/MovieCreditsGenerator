'use client';

import React, { useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import { AuthLayout } from '@/components/auth/AuthLayout';
import { AuthFormField } from '@/components/auth/AuthFormField';
import { AuthSubmitButton } from '@/components/auth/AuthSubmitButton';
import { AuthSuccessMessage } from '@/components/auth/AuthSuccessMessage';

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  if (!token) {
    return (
      <AuthSuccessMessage
        title="Invalid link"
        message="This password reset link is invalid or has expired."
        linkHref="/forgot-password"
        linkLabel="Request a new link"
      />
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setError('');
    setLoading(true);
    const result = await authClient.resetPassword({ newPassword, token: token! });
    setLoading(false);
    if (result.error) {
      setError(result.error.message ?? 'Failed to reset password');
    } else {
      setSuccess(true);
      setTimeout(() => router.push('/sign-in'), 2000);
    }
  }

  if (success) {
    return (
      <AuthSuccessMessage
        title="Password updated"
        message="Your password has been reset. Redirecting you to sign in…"
        linkHref="/sign-in"
        linkLabel="Go to sign in"
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <AuthFormField
        label="New password"
        type="password"
        value={newPassword}
        onChange={setNewPassword}
        placeholder="••••••••"
        required
        minLength={8}
        autoComplete="new-password"
      />

      <AuthFormField
        label="Confirm password"
        type="password"
        value={confirmPassword}
        onChange={setConfirmPassword}
        placeholder="••••••••"
        required
        minLength={8}
        autoComplete="new-password"
      />

      {error && (
        <p style={{ fontSize: 13, color: '#f87171', margin: 0 }}>{error}</p>
      )}

      <AuthSubmitButton loading={loading} label="Set new password" loadingLabel="Updating…" />
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthLayout
      mode="reset-password"
      title="Set new password"
      subtitle="Choose a strong password for your account."
    >
      <Suspense fallback={null}>
        <ResetPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}
