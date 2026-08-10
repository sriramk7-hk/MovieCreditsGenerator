import React from 'react';
import { Img, interpolate, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
import { OrnamentSpec, OrnamentPosition } from '@shared/types/template.types';

interface ResolvedPos {
  left?: number | string;
  top?: number | string;
  right?: number | string;
  bottom?: number | string;
  transform?: string;
}

function resolvePosition(
  position: OrnamentPosition,
  size: { w: number; h?: number },
  canvas: { width: number; height: number }
): ResolvedPos {
  if (typeof position === 'object' && 'x' in position) {
    return { left: position.x, top: position.y };
  }
  const w = size.w;
  const h = size.h ?? size.w;
  switch (position) {
    case 'top-left':
      return { left: 0, top: 0 };
    case 'top-right':
      return { right: 0, top: 0 };
    case 'top-center':
      return { left: (canvas.width - w) / 2, top: 0 };
    case 'bottom-left':
      return { left: 0, bottom: 0 };
    case 'bottom-right':
      return { right: 0, bottom: 0 };
    case 'bottom-center':
      return { left: (canvas.width - w) / 2, bottom: 0 };
    case 'center':
      return { left: (canvas.width - w) / 2, top: (canvas.height - h) / 2 };
    default:
      return { left: 0, top: 0 };
  }
}

function useOrnamentAnimation(
  animation: OrnamentSpec['animation'],
  speedSec: number
): { opacity: number; transform: string } {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  if (!animation || animation === 'none') {
    return { opacity: 1, transform: 'none' };
  }
  if (animation === 'fade-in') {
    const opacity = interpolate(t, [0, speedSec], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: Easing.out(Easing.cubic),
    });
    return { opacity, transform: 'none' };
  }
  if (animation === 'pulse') {
    const cycle = (t % speedSec) / speedSec;
    const scale = 1 + 0.05 * Math.sin(cycle * Math.PI * 2);
    return { opacity: 1, transform: `scale(${scale})` };
  }
  if (animation === 'sway') {
    const cycle = (t % speedSec) / speedSec;
    const rot = Math.sin(cycle * Math.PI * 2) * 3;
    return { opacity: 1, transform: `rotate(${rot}deg)` };
  }
  return { opacity: 1, transform: 'none' };
}

const SingleOrnament: React.FC<{ ornament: OrnamentSpec }> = ({ ornament }) => {
  const { width, height } = useVideoConfig();
  const pos = resolvePosition(ornament.position, ornament.size, { width, height });
  const { opacity, transform } = useOrnamentAnimation(
    ornament.animation,
    ornament.animationSpeed ?? 3
  );

  const offsetTransform =
    ornament.offsetX || ornament.offsetY
      ? ` translate(${ornament.offsetX ?? 0}px, ${ornament.offsetY ?? 0}px)`
      : '';

  return (
    <Img
      src={ornament.imageUrl}
      style={{
        position: 'absolute',
        width: ornament.size.w,
        height: ornament.size.h,
        opacity: (ornament.opacity ?? 1) * opacity,
        transform: transform === 'none' ? offsetTransform.trim() || undefined : transform + offsetTransform,
        transformOrigin: 'center',
        pointerEvents: 'none',
        ...pos,
      }}
    />
  );
};

export const OrnamentLayer: React.FC<{ ornaments: OrnamentSpec[] }> = ({ ornaments }) => {
  if (!ornaments?.length) return null;
  return (
    <>
      {ornaments.map((o) => (
        <SingleOrnament key={o.id} ornament={o} />
      ))}
    </>
  );
};
