'use client';

import React from 'react';

interface AuthSubmitButtonProps {
  loading: boolean;
  label: string;
  loadingLabel?: string;
}

export function AuthSubmitButton({
  loading,
  label,
  loadingLabel = 'Please wait…',
}: AuthSubmitButtonProps) {
  return (
    <button
      type="submit"
      disabled={loading}
      style={{
        width: '100%',
        padding: '14px 0',
        marginTop: 4,
        background: 'linear-gradient(135deg, #c9a227, #a8841e)',
        color: '#1a1412',
        border: 'none',
        borderRadius: 10,
        fontSize: 15,
        fontWeight: 600,
        cursor: loading ? 'not-allowed' : 'pointer',
        opacity: loading ? 0.7 : 1,
      }}
    >
      {loading ? loadingLabel : label}
    </button>
  );
}
