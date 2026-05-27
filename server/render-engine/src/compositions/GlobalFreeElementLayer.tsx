import React from 'react';
import { useCurrentFrame, useVideoConfig, Sequence, Img } from 'remotion';
import { FreeElement, VideoSequence } from '@shared/types/project.types';
import { buildTextEffectStyle } from '@shared/utils/textEffects';
import { FontLoader } from '../components/FontLoader';

interface Props {
  elements: FreeElement[];
  sequences: VideoSequence[];
  scrollSpeed: number;
  baseZIndex?: number;
}

const RemotionFreeAnimation: React.FC<{ el: FreeElement; frame: number; fps: number }> = ({ el, frame, fps }) => {
  const animType = el.animationType ?? 'none';
  const s = el.speed || 1;
  const t = frame / fps;
  const iteration = el.iteration ?? 'infinite';
  let style: React.CSSProperties = { display: 'block', width: el.width, height: el.height };

  if (animType === 'rotate') {
    const maxSec = iteration !== 'infinite' ? parseFloat(iteration) * (360 / s) : Infinity;
    style.transform = `rotate(${(Math.min(t, maxSec) * s * fps) / fps}deg)`;
  } else if (animType === 'pulse') {
    const maxCycles = iteration !== 'infinite' ? parseFloat(iteration) : Infinity;
    if (t / s >= maxCycles) {
      style.transform = 'scale(1)';
    } else {
      style.transform = `scale(${1 + 0.15 * Math.sin(((t % s) / s) * Math.PI * 2)})`;
    }
  } else if (animType === 'fade-in') {
    const maxReps = iteration !== 'infinite' ? parseFloat(iteration) : Infinity;
    style.opacity = Math.floor(t / s) >= maxReps ? 1 : Math.min(1, (t % s) / s);
  }

  return <Img src={el.url ?? ''} style={style} />;
};

export function GlobalFreeElementLayer({ elements, sequences, scrollSpeed, baseZIndex = 1 }: Props) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const elapsed = frame / fps;

  const usedFonts = React.useMemo(() => {
    const set = new Set<string>();
    elements.forEach(el => {
      if (el.type === 'text' && el.fontConfig?.fontFamily) set.add(el.fontConfig.fontFamily);
    });
    return Array.from(set);
  }, [elements]);

  // METHOD: 1 Use frame-based arithmetic to match CreditsRoll's Remotion <Sequence> timing exactly
  // let scrollY = 0;
  // let inScrollSegment = false;
  // let segStartFrame = 0;
  // for (const seq of sequences) {
  //   const segFrames = Math.ceil(seq.durationInSeconds * fps);
  //   const segEndFrame = segStartFrame + segFrames;
  //   if (frame >= segStartFrame && frame < segEndFrame) {
  //     if (seq.type === 'scroll') {
  //       scrollY = ((frame - segStartFrame) / fps) * scrollSpeed;
  //       inScrollSegment = true;
  //     }
  //     break;
  //   }
  //   segStartFrame = segEndFrame;
  // }


  // METHOS 2 Compute whether we're inside a scroll segment and what the scroll offset is
  let scrollY = 0;
  let inScrollSegment = false;
  let t = 0;
  for (const seq of sequences) {
    const end = t + seq.durationInSeconds;
    if (elapsed >= t && elapsed < end && seq.type === 'scroll') {
      scrollY = (elapsed - t) * scrollSpeed;
      inScrollSegment = true;
      break;
    }
    t = end;
  }

  return (
    <>
      <FontLoader fonts={usedFonts} />
      {elements.map((el, i) => {
        const layerZ = baseZIndex + (elements.length - i);
        const fromFrame = el.startTime != null ? Math.floor(el.startTime * fps) : null;
        const durFrames = el.durationInSeconds != null ? Math.ceil(el.durationInSeconds * fps) : null;
        el.height = el.height ?? 200
        el.width = el.width ?? 200

        // Relative elements are invisible during card sequences
        if (!el.fixed && !inScrollSegment) return null;

        const top = el.fixed ? el.y : el.y - scrollY;
        const left = el.x;

        // Skip off-screen relative elements
        if (!el.fixed && (top < -(el.height) || top > 1080)) return null;


        const inner = (
          <div style={{ position: 'absolute', left, top, width: el.width, height: el.height, zIndex: layerZ }}>
            {el.type === 'text'
              ? (
                <div style={{
                  width: el.width ?? 200,
                  minHeight: el.height ?? 40,
                  padding: '4px 8px',
                  wordBreak: 'break-word',
                  whiteSpace: 'pre-wrap',
                  boxSizing: 'border-box',
                  ...buildTextEffectStyle((el.fontConfig ?? {}) as any),
                }}>
                  {el.text ?? 'Text'}
                </div>
              ) : el.type === 'animation'
              ? <RemotionFreeAnimation el={el} frame={frame} fps={fps} />
              : <Img src={el.url ?? ''} style={{ display: 'block', width: el.width, height: el.height, objectFit: (el.objectFit ?? 'contain') as React.CSSProperties['objectFit'], borderRadius: el.borderRadius ?? 0, opacity: el.opacity ?? 1 }} />
            }
          </div>
        );

        if (fromFrame !== null && durFrames !== null) {
          return (
            <Sequence key={el.id} from={fromFrame} durationInFrames={durFrames}>
              {inner}
            </Sequence>
          );
        }
        return <React.Fragment key={el.id}>{inner}</React.Fragment>;
      })}
    </>
  );
}
