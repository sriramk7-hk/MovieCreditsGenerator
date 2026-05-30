'use client';

import React, { useMemo } from 'react';
import type { CreditSchema } from '../../types/credit.types';
import type { TemplateObject } from '../../types/template.types';
import type { VideoSequence } from '@shared/types/project.types';
import { CARD_TYPES as CAD_TY } from '@shared/types/project.types';
import type { OverrideMap } from '@shared/utils/resolveOverride';
import { ScrollContentPreview } from './ScrollPreview';
import { CardSequencePreview } from './CardSequencePreview';
import { SplitScreenPreview } from './SplitScreenPreview';

const CARD_TYPES = new Set(CAD_TY);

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
  selectedItem?: any;
  onImageDrag?: (entryId: string, offsetX: number, offsetY: number) => void;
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
  onAddScrollTextBlock?: (deptId: string, afterIndex: number) => void;
  onAddEntryTextBlock?: (roleId: string, afterIndex: number) => void;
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
  selectedItem,
  onImageDrag,
  onItemSelect,
  onRoleReorder,
  onRoleMakeInline,
  onRoleToggleLayout,
  onAddEntryTextBlock,
  selectedCardElementId,
  onSelectCardElement,
  onMoveTextElement,
  onMoveFreeElement,
  onResizeFreeElement,
  onDropImage,
  onAddScrollTextBlock,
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
      <ScrollContentPreview
        schema={schema}
        template={template}
        currentY={currentY}
        columns={columns}
        overrideMap={overrideMap}
        renderManifest={seq.renderManifest}
        scale={scale}
        canvasRef={canvasRef}
        selectedItem={selectedItem}
        onImageDrag={onImageDrag}
        onItemSelect={onItemSelect}
        onRoleReorder={onRoleReorder}
        onRoleMakeInline={onRoleMakeInline}
        onRoleToggleLayout={onRoleToggleLayout}
        onAddScrollTextBlock={onAddScrollTextBlock}
        onAddEntryTextBlock={onAddEntryTextBlock}
      />
    );
  }

  if (seq.type === 'split-screen') {
    const currentY = segElapsed * template.layout.scrollSpeed;
    const columns = template.layout.columns;
    return (
      <SplitScreenPreview
        schema={schema}
        template={template}
        currentY={currentY}
        columns={columns}
        elapsed={segElapsed}
        overrideMap={overrideMap}
        splitScreenConfig={seq.splitScreenConfig}
        renderManifest={seq.renderManifest}
        scale={scale}
        canvasRef={canvasRef}
        selectedItem={selectedItem}
        onImageDrag={onImageDrag}
        onItemSelect={onItemSelect}
        onRoleReorder={onRoleReorder}
        onRoleMakeInline={onRoleMakeInline}
        onRoleToggleLayout={onRoleToggleLayout}
        onAddScrollTextBlock={onAddScrollTextBlock}
        onAddEntryTextBlock={onAddEntryTextBlock}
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
