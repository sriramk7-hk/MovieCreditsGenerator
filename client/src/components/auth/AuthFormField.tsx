'use client';

import React from 'react';

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '12px 16px',
  boxSizing: 'border-box',
  background: '#fef9e7',
  border: 'none',
  borderRadius: 10,
  color: '#1a1412',
  fontSize: 15,
  outline: 'none',
};

interface AuthFormFieldProps {
  label: string;
  type?: React.HTMLInputTypeAttribute;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  minLength?: number;
  autoComplete?: string;
  footer?: React.ReactNode;
}

export function AuthFormField({
  label,
  type = 'text',
  value,
  onChange,
  placeholder,
  required,
  minLength,
  autoComplete,
  footer,
}: AuthFormFieldProps) {
  return (
    <div>
      <label style={{ fontSize: 13, color: '#777', display: 'block', marginBottom: 7 }}>
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        required={required}
        minLength={minLength}
        placeholder={placeholder}
        autoComplete={autoComplete}
        style={inputStyle}
      />
      {footer && <div style={{ textAlign: 'right', marginTop: 6 }}>{footer}</div>}
    </div>
  );
}
