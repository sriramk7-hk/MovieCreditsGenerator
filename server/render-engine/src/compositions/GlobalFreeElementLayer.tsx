import React from 'react';
import { useCurrentFrame, useVideoConfig, Sequence } from 'remotion';
import { FreeElement, VideoSequence } from '@shared/types/project.types';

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

  return <img src={el.url} alt="" draggable={false} style={style} />;
};

export function GlobalFreeElementLayer({ elements, sequences, scrollSpeed, baseZIndex = 1 }: Props) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const elapsed = frame / fps;

  // Compute whether we're inside a scroll segment and what the scroll offset is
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
      {elements.map((el, i) => {
        const layerZ = baseZIndex + (elements.length - i);
        console.log(layerZ)
        const fromFrame = el.startTime != null ? Math.floor(el.startTime * fps) : null;
        const durFrames = el.durationInSeconds != null ? Math.ceil(el.durationInSeconds * fps) : null;

        // Relative elements are invisible during card sequences
        if (!el.fixed && !inScrollSegment) return null;

        const top = el.fixed ? el.y : el.y - scrollY;
        const left = el.x;

        // Skip off-screen relative elements
        if (!el.fixed && (top < -(el.height ?? 200) || top > 1080)) return null;

        const inner = (
          <div style={{ position: 'absolute', left, top, width: el.width, height: el.height, zIndex: layerZ }}>
            {el.type === 'animation'
              ? <RemotionFreeAnimation el={el} frame={frame} fps={fps} />
              : <img src={el.url} alt="" draggable={false} style={{ display: 'block', width: el.width, height: el.height, objectFit: 'contain' }} />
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
