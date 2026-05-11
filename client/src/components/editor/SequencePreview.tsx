'use client';

import React, { useMemo } from 'react';
import type { CreditSchema } from '../../types/credit.types';
import type { TemplateObject } from '../../types/template.types';
import type { FreeElement, VideoSequence } from '@shared/types/project.types';
import type { OverrideMap } from '@shared/utils/resolveOverride';
import { ScrollPreview } from './ScrollPreview';
import { CardSequencePreview } from './CardSequencePreview';

const CARD_TYPES = new Set(['card', 'opening-card', 'name-card', 'end-card']);

interface SequencePreviewProps {
  schema: CreditSchema;
  template: TemplateObject;
  sequences: VideoSequence[];
  elapsed: number;
  isPlaying: boolean;
  setElapsed: (v: number) => void;
  overrideMap: OverrideMap;
  scale: number;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  freeElements?: FreeElement[];
  selectedFreeElementId?: string | null;
  selectedItem?: any;
  onImageDrag?: (entryId: string, offsetX: number, offsetY: number) => void;
  onFreeElementDrag?: (id: string, x: number, y: number) => void;
  onFreeElementResize?: (id: string, width: number, height: number, x: number, y: number) => void;
  onFreeElementSelect?: (id: string | null) => void;
  onItemSelect?: (item: any) => void;
  onRoleReorder?: (draggedId: string, targetId: string, position: 'before' | 'after') => void;
  onRoleMakeInline?: (roleId: string) => void;
  onRoleToggleLayout?: (roleId: string) => void;
  // Card element props
  selectedCardElementId?: string | null;
  onSelectCardElement?: (id: string | null) => void;
  onMoveTextElement?: (seqId: string, elId: string, x: number, y: number) => void;
  onMoveFreeElement?: (seqId: string, elId: string, x: number, y: number) => void;
  onResizeFreeElement?: (seqId: string, elId: string, w: number, h: number, x: number, y: number) => void;
  onDropImage?: (seqId: string, url: string, x: number, y: number) => void;
}

interface ComputedSegment {
  seq: VideoSequence;
  startSec: number;
  endSec: number;
}

function useComputedSegments(sequences: VideoSequence[]): ComputedSegment[] {
  return useMemo(() => {
    let t = 0;
    return sequences.map((seq) => {
      const seg: ComputedSegment = { seq, startSec: t, endSec: t + seq.durationInSeconds };
      t += seq.durationInSeconds;
      return seg;
    });
  }, [sequences]);
}

export function SequencePreview({
  schema,
  template,
  sequences,
  elapsed,
  overrideMap,
  scale,
  canvasRef,
  freeElements,
  selectedFreeElementId,
  selectedItem,
  onImageDrag,
  onFreeElementDrag,
  onFreeElementResize,
  onFreeElementSelect,
  onItemSelect,
  onRoleReorder,
  onRoleMakeInline,
  onRoleToggleLayout,
  selectedCardElementId,
  onSelectCardElement,
  onMoveTextElement,
  onMoveFreeElement,
  onResizeFreeElement,
  onDropImage,
}: SequencePreviewProps) {
  const computedSegments = useComputedSegments(sequences);

  const active =
    computedSegments.find((s) => elapsed >= s.startSec && elapsed < s.endSec) ??
    computedSegments[computedSegments.length - 1];

  if (!active) return null;

  const { seq } = active;
  const segElapsed = Math.max(0, elapsed - active.startSec);

  if (seq.type === 'scroll') {
    const currentY = segElapsed * template.layout.scrollSpeed;
    const columns = template.layout.columns;

    return (
      <ScrollPreview
        schema={schema}
        template={template}
        currentY={currentY}
        columns={columns}
        overrideMap={overrideMap}
        scale={scale}
        canvasRef={canvasRef}
        freeElements={freeElements}
        selectedFreeElementId={selectedFreeElementId}
        selectedItem={selectedItem}
        onImageDrag={onImageDrag}
        onFreeElementDrag={onFreeElementDrag}
        onFreeElementResize={onFreeElementResize}
        onFreeElementSelect={onFreeElementSelect}
        onItemSelect={onItemSelect}
        onRoleReorder={onRoleReorder}
        onRoleMakeInline={onRoleMakeInline}
        onRoleToggleLayout={onRoleToggleLayout}
      />
    );
  }

  if (CARD_TYPES.has(seq.type)) {
    return (
      <CardSequencePreview
        seq={seq}
        template={template}
        elapsed={segElapsed}
        scale={scale}
        selectedCardElementId={selectedCardElementId ?? null}
        onSelectElement={onSelectCardElement ?? (() => {})}
        onMoveTextElement={(elId, x, y) => onMoveTextElement?.(seq.id, elId, x, y)}
        onMoveFreeElement={(elId, x, y) => onMoveFreeElement?.(seq.id, elId, x, y)}
        onResizeFreeElement={(elId, w, h, x, y) => onResizeFreeElement?.(seq.id, elId, w, h, x, y)}
        onDropImage={(url, x, y) => onDropImage?.(seq.id, url, x, y)}
      />
    );
  }

  return null;
}
