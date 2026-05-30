'use client';

import { useRef } from 'react';
import { CreditSchema } from '../../types/credit.types';
import { TemplateObject } from '../../types/template.types';
import { ManifestItem, SplitScreenConfig } from '@shared/types/project.types';
import { ScrollContentPreview } from './ScrollPreview';
import { HorizontalTickerPreview } from './HorizontalTickerPreview';
import { OverrideMap } from '@shared/utils/resolveOverride';

type SelectedItem = { id: string; type: 'entry' | 'role' | 'dept' | 'text-block' | 'manifest-image' } | null;

interface SplitScreenPreviewProps {
  schema: CreditSchema;
  template: TemplateObject;
  currentY: number;
  columns: number;
  elapsed: number;
  overrideMap: OverrideMap;
  splitScreenConfig?: SplitScreenConfig;
  renderManifest?: ManifestItem[];
  // Interactive props — same set as ScrollContentPreview
  scale?: number;
  canvasRef?: React.RefObject<HTMLDivElement | null>;
  selectedItem?: SelectedItem;
  onImageDrag?: (entryId: string, offsetX: number, offsetY: number) => void;
  onItemSelect?: (item: SelectedItem) => void;
  onRoleReorder?: (draggedId: string, targetId: string, position: 'before' | 'after') => void;
  onRoleMakeInline?: (roleId: string) => void;
  onRoleToggleLayout?: (roleId: string) => void;
  onAddScrollTextBlock?: (deptId: string, afterIndex: number) => void;
  onAddEntryTextBlock?: (roleId: string, afterIndex: number) => void;
}

export function SplitScreenPreview({
  schema,
  template,
  currentY,
  columns,
  elapsed,
  overrideMap,
  splitScreenConfig,
  renderManifest,
  scale,
  canvasRef,
  selectedItem,
  onImageDrag,
  onItemSelect,
  onRoleReorder,
  onRoleMakeInline,
  onRoleToggleLayout,
  onAddScrollTextBlock,
  onAddEntryTextBlock,
}: SplitScreenPreviewProps) {

  const dummyCanvasRef = useRef<HTMLDivElement>(null);

  const position = splitScreenConfig?.position ?? (template.layout as any).splitPosition ?? 'right';
  const ratio = splitScreenConfig?.brollRatio ?? (template.layout as any).splitRatio ?? 0.5;

  const isHorizontal = position === 'top' || position === 'bottom';
  const visualFlex = ratio;
  const creditsFlex = 1 - ratio;

  let flexDirection: 'row' | 'row-reverse' | 'column' | 'column-reverse' = 'row';
  if (position === 'left') flexDirection = 'row-reverse';
  if (position === 'right') flexDirection = 'row';
  if (position === 'top') flexDirection = 'column-reverse';
  if (position === 'bottom') flexDirection = 'column';

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection }}>
      {/* B-Roll Placeholder */}
      <div style={{
        flex: visualFlex,
        width: isHorizontal ? '100%' : 'auto',
        height: isHorizontal ? 'auto' : '100%',
        background: 'linear-gradient(135deg, #111 0%, #000 100%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRight: !isHorizontal ? '1px solid var(--border-subtle)' : 'none',
        borderBottom: isHorizontal ? '1px solid var(--border-subtle)' : 'none',
      }}>
        <div style={{ textAlign: 'center', opacity: 0.3 }}>
          <div style={{ fontSize: isHorizontal ? 20 : 40, marginBottom: 8 }}>🎬</div>
          <p style={{ color: '#fff', fontSize: isHorizontal ? 8 : 10, letterSpacing: '0.2em', textTransform: 'uppercase' }}>
            B-Roll Placeholder
          </p>
        </div>
      </div>

      {/* Credits Side */}
      <div style={{
        flex: creditsFlex,
        position: 'relative',
        overflow: 'hidden',
        width: isHorizontal ? '100%' : 'auto',
        height: isHorizontal ? 'auto' : '100%',
      }}>
        {isHorizontal ? (
          <HorizontalTickerPreview
            schema={schema}
            template={template}
            elapsed={elapsed}
            scrollSpeed={template.layout.scrollSpeed}
          />
        ) : (
          <ScrollContentPreview
            schema={schema}
            template={template}
            currentY={currentY}
            columns={columns}
            overrideMap={overrideMap}
            renderManifest={renderManifest}
            scale={scale ?? 1}
            canvasRef={canvasRef ?? dummyCanvasRef}
            selectedItem={selectedItem}
            onImageDrag={onImageDrag}
            onItemSelect={onItemSelect}
            onRoleReorder={onRoleReorder}
            onRoleMakeInline={onRoleMakeInline}
            onRoleToggleLayout={onRoleToggleLayout}
            onAddScrollTextBlock={onAddScrollTextBlock}
            onAddEntryTextBlock={onAddEntryTextBlock}
          />
        )}

        {/* Vignette */}
        <div style={{
          position: 'absolute', inset: 0,
          background: isHorizontal
            ? 'linear-gradient(to bottom, rgba(0,0,0,0.3) 0%, transparent 15%, transparent 85%, rgba(0,0,0,0.3) 100%)'
            : 'linear-gradient(to right, rgba(0,0,0,0.3) 0%, transparent 15%, transparent 85%, rgba(0,0,0,0.3) 100%)',
          pointerEvents: 'none',
        }} />
      </div>
    </div>
  );
}
