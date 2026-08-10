import React from 'react';
import { AbsoluteFill, Img } from 'remotion';
import {
  TemplateObject,
  BackdropSpec,
  BorderOverlaySpec,
  OrnamentSpec,
} from '@shared/types/template.types';
import { OrnamentLayer } from '../components/OrnamentLayer';

export interface LayeredBackdropOverrides {
  backdrop?: BackdropSpec;
  borderOverlay?: BorderOverlaySpec;
  ornaments?: OrnamentSpec[];
}

interface LayeredBackdropProps {
  template: TemplateObject;
  override?: LayeredBackdropOverrides;
  /**
   * When set, replaces the template's solid background color for THIS sequence
   * only. Used by card sequences whose `sequenceOverrides.backgroundColor`
   * should tint the layered stack rather than paint on top of it.
   */
  solidBackgroundOverride?: string;
  children: React.ReactNode;
}

/**
 * Central z-stack for cinematic sequence visuals. Rendered depth (back → front):
 *
 *   1. Solid template color (or transparent if skipSolidBackground)
 *   2. Backdrop image (textured paper, blend mode support)
 *   3. Ornaments with zLayer='behind-content'
 *   4. Sequence children (scroll, card, split, ai-html)
 *   5. Ornaments with zLayer='above-content' (default)
 *   6. Border overlay (decorative frame)
 *   7. Ornaments with zLayer='above-border'
 *
 * NOTE (legacy fallback role): backdrop and border are now first-class layers
 * modeled as `FreeElement` with `type: 'backdrop' | 'border'` — added via the
 * editor's "+ Add backdrop layer" / "+ Add border layer" buttons and rendered
 * through the FreeElementItem path in SequenceComposition. LayeredBackdrop
 * keeps rendering template-level `backdrop` / `borderOverlay` so projects
 * saved BEFORE the layer refactor keep looking identical. Ornaments still live
 * on the template and are still rendered here.
 *
 * All template-level layered props are optional — an unstyled template renders
 * identically to before LayeredBackdrop was introduced.
 */
export const LayeredBackdrop: React.FC<LayeredBackdropProps> = ({
  template,
  override,
  solidBackgroundOverride,
  children,
}) => {
  const backdrop = override?.backdrop ?? template.backdrop;
  const border = override?.borderOverlay ?? template.borderOverlay;
  const ornaments = override?.ornaments ?? template.ornaments ?? [];

  const behind = ornaments.filter((o) => o.zLayer === 'behind-content');
  const aboveContent = ornaments.filter((o) => !o.zLayer || o.zLayer === 'above-content');
  const aboveBorder = ornaments.filter((o) => o.zLayer === 'above-border');

  return (
    <AbsoluteFill
      style={{
        background: solidBackgroundOverride ?? template.colors.background,
      }}
    >
      {backdrop?.imageUrl ? (
        <Img
          src={backdrop.imageUrl}
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: backdrop.opacity ?? 1,
            mixBlendMode: (backdrop.blendMode as any) ?? 'normal',
            pointerEvents: 'none',
          }}
        />
      ) : null}

      {behind.length > 0 && (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <OrnamentLayer ornaments={behind} />
        </AbsoluteFill>
      )}

      {children}

      {aboveContent.length > 0 && (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <OrnamentLayer ornaments={aboveContent} />
        </AbsoluteFill>
      )}

      {border?.imageUrl ? (
        <AbsoluteFill style={{ pointerEvents: 'none', padding: border.inset ?? 0 }}>
          <Img
            src={border.imageUrl}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'fill',
              opacity: border.opacity ?? 1,
            }}
          />
        </AbsoluteFill>
      ) : null}

      {aboveBorder.length > 0 && (
        <AbsoluteFill style={{ pointerEvents: 'none' }}>
          <OrnamentLayer ornaments={aboveBorder} />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
