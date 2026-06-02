'use client';

import React from 'react';

interface AuthSuccessMessageProps {
  title: string;
  message: string;
  linkHref?: string;
  linkLabel?: string;
}

export function AuthSuccessMessage({
  title,
  message,
  linkHref,
  linkLabel,
}: AuthSuccessMessageProps) {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 12,
      padding: '24px 0',
      textAlign: 'center',
    }}>
      <div style={{
        width: 52,
        height: 52,
        borderRadius: '50%',
        background: 'rgba(201, 162, 39, 0.12)',
        border: '2px solid #c9a227',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 22,
        color: '#c9a227',
      }}>
        ✓
      </div>
      <h3 style={{ fontSize: 18, fontWeight: 700, color: '#ffffff', margin: 0 }}>
        {title}
      </h3>
      <p style={{ fontSize: 14, color: '#777', margin: 0, lineHeight: 1.6 }}>
        {message}
      </p>
      {linkHref && linkLabel && (
        <a
          href={linkHref}
          style={{
            fontSize: 13,
            color: '#c9a227',
            textDecoration: 'none',
            fontWeight: 600,
            marginTop: 8,
          }}
        >
          {linkLabel}
        </a>
      )}
    </div>
  );
}
