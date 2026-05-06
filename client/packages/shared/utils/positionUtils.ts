import React from 'react';
import { StyleOverride } from '../types/project.types';

// Generates a valid 24-char hex MongoDB ObjectId (timestamp prefix + random bytes).
// Using _id: generateObjectId() when creating new subdocuments ensures the ID
// survives Mongoose casting on both the credits save and the project overrides save.
export function generateObjectId(): string {
  const ts = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  const rnd = Array.from({ length: 16 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  return ts + rnd;
}

export function offsetTransform(override?: StyleOverride): React.CSSProperties {
  const x = override?.offsetX ?? 0;
  const y = override?.offsetY ?? 0;
  return (x !== 0 || y !== 0)
    ? { transform: `translate(${x}px, ${y}px)`, zIndex: override?.zIndex ?? 1, position: 'relative' }
    : {};
}

export function fixedAnchorStyle(override: StyleOverride): React.CSSProperties {
  const x = override.offsetX ?? 0;
  const y = override.offsetY ?? 0;
  const base: React.CSSProperties = { position: 'absolute', zIndex: override.zIndex ?? 10 };
  switch (override.position) {
    case 'right':  return { ...base, right:  x, top:    y };
    case 'top':    return { ...base, top:    y, left:   x };
    case 'bottom': return { ...base, bottom: y, left:   x };
    default:       return { ...base, left:   x, top:    y };
  }
}
