// Shared card-segment animation builder.
// Used by both the Remotion render engine and the browser previews so the
// editor preview matches the final render exactly.

export type CardAnimationType =
  | 'none'
  | 'fade'
  | 'slide'
  | 'slideHorizontal'
  | 'zoom'
  | 'blur'
  | 'flip';

export interface CardAnimationStyle {
  opacity: number;
  transform: string;
  filter: string;
}

export interface CardAnimationOption {
  value: CardAnimationType;
  label: string;
}

export const CARD_ANIMATION_OPTIONS: CardAnimationOption[] = [
  { value: 'none',            label: 'None'       },
  { value: 'fade',            label: 'Fade'       },
  { value: 'slide',           label: 'Slide'      },
  { value: 'slideHorizontal', label: 'Slide Horz' },
  { value: 'zoom',            label: 'Zoom'       },
  { value: 'blur',            label: 'Blur'       },
  { value: 'flip',            label: 'Flip'       },
];

const DEFAULT_ENTER_FRACTION = 0.1;
const DEFAULT_EXIT_FRACTION = 0.1;

// Smooth ease-in-out for entry/exit movement.
function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

export interface CardAnimationOpts {
  // Fraction of the segment used for the enter window. Clamped to [0, 0.5].
  enterFraction?: number;
  // Fraction of the segment used for the exit window. Clamped to [0, 0.5].
  exitFraction?: number;
}

// Convert seconds-based animation duration into a fraction of the segment.
// Caps each side at 0.5 so combined enter+exit never exceeds the segment.
export function animationFraction(durationSec: number | undefined, segmentSec: number): number {
  if (durationSec === undefined || segmentSec <= 0) return DEFAULT_ENTER_FRACTION;
  if (durationSec <= 0) return 0;
  return Math.min(0.5, durationSec / segmentSec);
}

export function buildCardAnimationStyle(
  progress: number,
  animationType?: string,
  opts?: CardAnimationOpts,
): CardAnimationStyle {
  const p = Math.max(0, Math.min(1, progress));
  const type = (animationType ?? 'fade') as CardAnimationType;

  const enterEnd = Math.max(0, Math.min(0.5, opts?.enterFraction ?? DEFAULT_ENTER_FRACTION));
  const exitStart = 1 - Math.max(0, Math.min(0.5, opts?.exitFraction ?? DEFAULT_EXIT_FRACTION));

  const fadeOpacity = (q: number): number => {
    if (enterEnd > 0 && q < enterEnd) return q / enterEnd;
    if (exitStart < 1 && q > exitStart) return (1 - q) / (1 - exitStart);
    return 1;
  };

  const windowProgress = (q: number): { enterT: number | null; exitT: number | null } => {
    if (enterEnd > 0 && q < enterEnd) return { enterT: easeInOut(q / enterEnd), exitT: null };
    if (exitStart < 1 && q > exitStart) return { enterT: null, exitT: easeInOut((q - exitStart) / (1 - exitStart)) };
    return { enterT: null, exitT: null };
  };

  if (type === 'none') {
    return { opacity: 1, transform: 'none', filter: 'none' };
  }

  const opacity = fadeOpacity(p);

  if (type === 'fade') {
    return { opacity, transform: 'none', filter: 'none' };
  }

  const { enterT, exitT } = windowProgress(p);

  if (type === 'slide') {
    let y = 0;
    if (enterT !== null) y = (1 - enterT) * 50;
    else if (exitT !== null) y = -exitT * 50;
    return { opacity, transform: `translateY(${y}px)`, filter: 'none' };
  }

  if (type === 'slideHorizontal') {
    let x = 0;
    if (enterT !== null) x = (1 - enterT) * 60;
    else if (exitT !== null) x = -exitT * 60;
    return { opacity, transform: `translateX(${x}px)`, filter: 'none' };
  }

  if (type === 'zoom') {
    let scale = 1;
    if (enterT !== null) scale = 0.85 + enterT * 0.15;
    else if (exitT !== null) scale = 1 + exitT * 0.15;
    return { opacity, transform: `scale(${scale})`, filter: 'none' };
  }

  if (type === 'blur') {
    let blur = 0;
    if (enterT !== null) blur = (1 - enterT) * 12;
    else if (exitT !== null) blur = exitT * 12;
    return { opacity, transform: 'none', filter: `blur(${blur}px)` };
  }

  if (type === 'flip') {
    let rotate = 0;
    if (enterT !== null) rotate = (1 - enterT) * 60;
    else if (exitT !== null) rotate = -exitT * 60;
    return { opacity, transform: `perspective(1200px) rotateY(${rotate}deg)`, filter: 'none' };
  }

  return { opacity, transform: 'none', filter: 'none' };
}
