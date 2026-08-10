'use client';

import React, { useMemo, useRef, useState } from 'react';
import { CreditSchema, Role, isTextBlock } from '../../types/credit.types';
import { TemplateObject } from '../../types/template.types';
import {
  OverrideMap, getOverride,
} from '@shared/utils/resolveOverride';
import { offsetTransform, fixedAnchorStyle } from '@shared/utils/positionUtils';
import { ManifestItem, StyleOverride } from '@shared/types/project.types';
import { buildTextEffectStyle } from '@shared/utils/textEffects';
import { groupIntoDisplayRows, displayRowKey } from '@shared/utils/manifestGrouping';

const FREE_EL_KEYFRAMES = `
  @keyframes sp-spin     { to { transform: rotate(360deg); } }
  @keyframes sp-pulse    { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.15); } }
  @keyframes sp-fadein   { from { opacity: 0; } to { opacity: 1; } }
  @keyframes sp-role-drop { 0% { background: rgba(255,200,50,0.22); box-shadow: 0 0 0 2px rgba(255,200,50,0.5); } 100% { background: transparent; box-shadow: none; } }
`;

type SelectedItem = { id: string; type: 'entry' | 'role' | 'dept' | 'text-block' | 'manifest-image' } | null;

// ── InsertionZone — visible gap between roles when dragging a text block ──────
function InsertionZone({
  deptId,
  afterIndex,
  isActive,
  dragActive,
  minHeight = 0,
  onDrop,
  onEnter,
  onLeave,
}: {
  deptId: string;
  afterIndex: number;
  isActive: boolean;
  dragActive: boolean;
  minHeight?: number;
  onDrop: (deptId: string, afterIndex: number) => void;
  onEnter: (zoneId: string) => void;
  onLeave: () => void;
}) {
  const zoneId = `${deptId}::${afterIndex}`;
  const height = isActive ? 64 : dragActive ? Math.max(minHeight, 44) : Math.max(minHeight, 4);
  return (
    <div
      style={{
        flex: '1 1 100%',
        height,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'height 0.12s ease, background 0.12s',
        background: isActive ? 'rgba(255,215,0,0.07)' : dragActive ? 'rgba(255,215,0,0.02)' : 'transparent',
        border: isActive ? '1px dashed rgba(255,215,0,0.45)' : dragActive ? '1px dashed rgba(255,215,0,0.15)' : '1px dashed transparent',
        borderRadius: 4,
        cursor: dragActive ? 'copy' : 'default',
        pointerEvents: 'auto',
        boxSizing: 'border-box',
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('application/x-scroll-text-block')) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        onEnter(zoneId);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) onLeave();
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onDrop(deptId, afterIndex);
      }}
    >
      {isActive && (
        <span style={{ fontSize: 9, color: 'rgba(255,215,0,0.7)', letterSpacing: '0.08em', textTransform: 'uppercase', pointerEvents: 'none' }}>
          + drop text block here
        </span>
      )}
      {!isActive && dragActive && (
        <span style={{ fontSize: 8, color: 'rgba(255,215,0,0.3)', letterSpacing: '0.06em', textTransform: 'uppercase', pointerEvents: 'none' }}>
          ↓
        </span>
      )}
    </div>
  );
}

interface ScrollPreviewProps {
  schema: CreditSchema;
  template: TemplateObject;
  currentY: number;
  columns: number;
  overrideMap: OverrideMap;
  scale: number;
  canvasRef: React.RefObject<HTMLDivElement | null>;
  onImageDrag?: (entryId: string, offsetX: number, offsetY: number) => void;
  selectedItem?: SelectedItem;
  onItemSelect?: (item: SelectedItem) => void;
  onRoleReorder?: (draggedId: string, targetId: string, position: 'before' | 'after') => void;
  onRoleMakeInline?: (roleId: string) => void;
  onRoleToggleLayout?: (roleId: string) => void;
  onAddScrollTextBlock?: (deptId: string, afterIndex: number) => void;
  onAddEntryTextBlock?: (roleId: string, afterIndex: number) => void;
}

// ── ManifestScrollContent ─────────────────────────────────────────────────────
// Renders only the items in the renderManifest array.  Used by ScrollPreview
// when a scroll segment has an explicit manifest set.

export function ManifestScrollContent({
  schema,
  template,
  currentY,
  renderManifest,
  overrideMap,
  columns,
  selectedItem,
  onItemSelect,
}: {
  schema: CreditSchema;
  template: TemplateObject;
  currentY: number;
  renderManifest: ManifestItem[];
  overrideMap: OverrideMap;
  columns: number;
  selectedItem?: SelectedItem;
  onItemSelect?: (item: SelectedItem) => void;
}) {
  const { colors, fonts, spacing } = template;

  const rolesMap = useMemo(() => {
    const m = new Map<string, Role>();
    schema.departments.forEach(dept =>
      dept.roles.forEach(item => {
        if (!isTextBlock(item)) m.set((item as any)._id || item.id, item as Role);
      })
    );
    return m;
  }, [schema]);

  const textBlockMap = useMemo(() => {
    const m = new Map<string, any>();
    schema.departments.forEach(dept =>
      dept.roles.forEach(item => {
        if (isTextBlock(item)) m.set((item as any)._id || item.id, item);
      })
    );
    return m;
  }, [schema]);

  const selectionStyle = (id: string, type: NonNullable<SelectedItem>['type']): React.CSSProperties => ({
    outline: selectedItem?.id === id && selectedItem?.type === type ? '2px dashed rgba(255,215,0,0.6)' : 'none',
    outlineOffset: 3,
    cursor: 'pointer',
    pointerEvents: 'auto',
  });

  if (renderManifest.length === 0) {
    return (
      <div style={{
        position: 'absolute', inset: 0,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexDirection: 'column', gap: 16, pointerEvents: 'none',
      }}>
        <div style={{
          border: '2px dashed rgba(255,200,50,0.22)', borderRadius: 12,
          padding: '48px 72px',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14,
        }}>
          <span style={{ fontSize: 32, opacity: 0.25 }}>↓</span>
          <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.35)', textAlign: 'center', maxWidth: 320, lineHeight: 1.5 }}>
            Drag roles, text blocks, or images from the <strong style={{ color: 'rgba(255,200,50,0.5)' }}>Tools</strong> panel to the manifest dropzone
          </span>
        </div>
      </div>
    );
  }

  // Render a single manifest item. `flexBasis` controls whether it claims the full
  // row width (solo) or shares equally with siblings (inside a row group).
  const renderItem = (item: ManifestItem, flexBasis: string): React.ReactNode => {
    const idStr = item.targetId;

    if (item.itemType === 'image') {
      if (!item.imageUrl) return null;
      const isImgSelected = selectedItem?.id === idStr && selectedItem?.type === 'manifest-image';
      return (
        <div
          style={{
            flex: flexBasis, padding: '20px 0', display: 'flex', justifyContent: 'center',
            cursor: 'pointer', pointerEvents: 'auto',
            outline: isImgSelected ? '2px dashed rgba(255,215,0,0.6)' : 'none',
            outlineOffset: 3,
          }}
          onClick={(e) => { e.stopPropagation(); onItemSelect?.({ id: idStr, type: 'manifest-image' }); }}
        >
          <img
            src={item.imageUrl}
            alt=""
            draggable={false}
            style={{ maxWidth: item.imageWidth ?? 600, maxHeight: item.imageHeight ?? 400, objectFit: (item.imageObjectFit ?? 'contain') as React.CSSProperties['objectFit'], borderRadius: item.imageBorderRadius ?? 0, opacity: item.imageOpacity ?? 1 }}
          />
        </div>
      );
    }

    if (item.itemType === 'text-block') {
      const blk = textBlockMap.get(idStr);
      const content = blk?.textContent ?? item.textContent;
      if (!content) return null;
      return (
        <div
          style={{
            ...(item.width
              ? { flex: '0 0 auto', width: item.width, marginLeft: 'auto', marginRight: 'auto' }
              : { flex: flexBasis }),
            padding: '12px 0',
            ...buildTextEffectStyle({ ...fonts.entryName, ...(blk?.styleOverride ?? {}), ...(item.styleOverride ?? {}) }, { projectTextColor: colors.entryName }),
            ...selectionStyle(idStr, 'text-block'),
          }}
          onClick={(e) => { e.stopPropagation(); onItemSelect?.({ id: idStr, type: 'text-block' }); }}
        >
          {content}
        </div>
      );
    }

    // Role item
    const role = rolesMap.get(idStr);
    if (!role) return null;
    const roleOverride = getOverride(overrideMap, 'role', idStr);
    if (roleOverride?.isFixed) return null;
    const roleCols = roleOverride?.columns || columns;
    const roleCharPos = roleOverride?.characterPosition || template.layout.characterPosition;
    const realEntries = role.entries.filter(e => !isTextBlock(e));
    const colGap = spacing.titleEntryGap ?? spacing.entryGap;
    const isRoleSelected = selectedItem?.id === idStr && selectedItem?.type === 'role';
    const titlePos = roleOverride?.roleTitlePosition ?? template.layout.roleTitlePosition ?? 'top';
    const titleColWidth = 50;

    const outerStyle: React.CSSProperties = {
      ...(item.width
        ? { flex: '0 0 auto', width: item.width, marginLeft: 'auto', marginRight: 'auto' }
        : { flex: flexBasis }),
      minWidth: 0,
      marginBottom: spacing.roleGap,
      ...offsetTransform(roleOverride),
    };

    const entryNodes = role.entries.map((entry, idx) => {
      if (isTextBlock(entry)) return null;
      const entryId = entry._id || entry.id || '';
      const entryOverride = getOverride(overrideMap, 'entry', entryId);
      if (entryOverride?.isFixed) return null;
      const realIdx = realEntries.indexOf(entry as any);
      const isLastInRow = (realIdx + 1) % roleCols === 0 || (realIdx + 1) === realEntries.length;
      const isEntrySelected = selectedItem?.id === entryId && selectedItem?.type === 'entry';
      const charStyle: React.CSSProperties = buildTextEffectStyle(
        { ...(fonts.characterName || fonts.entryName), ...entryOverride },
        { projectTextColor: colors.characterName }
      );
      const ta = entryOverride?.textAlign;
      const entryJustify = titlePos === 'left' ? 'flex-start' : (ta === 'left' ? 'flex-start' : ta === 'right' ? 'flex-end' : 'center');
      return (
        <React.Fragment key={idx}>
          <div
            style={{
              width: roleCols > 1 ? `calc(${100 / roleCols}% - ${spacing.entryGap}px)` : '100%',
              height: spacing.lineHeight, lineHeight: `${spacing.lineHeight}px`,
              marginRight: roleCols > 1 && !isLastInRow ? spacing.entryGap : 0,
              display: 'flex', alignItems: 'baseline', justifyContent: entryJustify, gap: 12,
              ...buildTextEffectStyle({ ...fonts.entryName, ...entryOverride }, { projectTextColor: colors.entryName }),
              ...offsetTransform(entryOverride),
              cursor: 'pointer', pointerEvents: 'auto',
              outline: isEntrySelected ? '2px dashed rgba(255,215,0,0.6)' : 'none',
              outlineOffset: 3,
            }}
            onClick={(e) => { e.stopPropagation(); onItemSelect?.({ id: entryId, type: 'entry' }); }}
          >
            {roleCharPos === 'left' && (entry as any).characterName && <span style={charStyle}>{(entry as any).characterName}</span>}
            <span>{(entry as any).name}</span>
            {roleCharPos !== 'left' && (entry as any).characterName && <span style={charStyle}>{(entry as any).characterName}</span>}
          </div>
          {isLastInRow && <div style={{ width: '100%', height: spacing.entryGap }} />}
        </React.Fragment>
      );
    });

    if (titlePos === 'left') {
      return (
        <div style={outerStyle}>
          <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', width: '100%', textAlign: 'left' }}>
            {role.title && (
              <div style={{ width: `${titleColWidth}%`, flexShrink: 0, paddingRight: colGap, boxSizing: 'border-box' }}>
                <div
                  style={{
                    ...buildTextEffectStyle({ ...fonts.roleTitle, ...roleOverride }, { projectTextColor: colors.roleTitle }),
                    textAlign: 'right',
                    ...selectionStyle(idStr, 'role'),
                    outline: isRoleSelected ? '2px dashed rgba(255,215,0,0.6)' : 'none',
                    outlineOffset: 3,
                  }}
                  onClick={(e) => { e.stopPropagation(); onItemSelect?.({ id: idStr, type: 'role' }); }}
                >
                  {role.title}
                </div>
              </div>
            )}
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-start', alignContent: 'flex-start', textAlign: 'left' }}>
              {entryNodes}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div style={outerStyle}>
        {role.title && (
          <div
            style={{
              ...buildTextEffectStyle({ ...fonts.roleTitle, ...roleOverride }, { projectTextColor: colors.roleTitle }),
              height: spacing.lineHeight, lineHeight: `${spacing.lineHeight}px`, marginBottom: colGap,
              ...selectionStyle(idStr, 'role'),
              outline: isRoleSelected ? '2px dashed rgba(255,215,0,0.6)' : 'none',
              outlineOffset: 3,
            }}
            onClick={(e) => { e.stopPropagation(); onItemSelect?.({ id: idStr, type: 'role' }); }}
          >
            {role.title}
          </div>
        )}
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', maxWidth: roleCols > 1 ? '85%' : '100%', margin: '0 auto' }}>
          {entryNodes}
        </div>
      </div>
    );
  };

  // Group adjacent same-rowGroup items into one flex row, identical logic to the
  // render engine (groupIntoDisplayRows is the shared utility).
  const displayRows = groupIntoDisplayRows(renderManifest);

  return (
    <div style={{ position: 'absolute', width: '100%', top: '100%', paddingLeft: spacing.leftMargin ?? 0, paddingRight: spacing.rightMargin ?? 0, boxSizing: 'border-box', transform: `translateY(-${currentY}px)`, textAlign: 'center', willChange: 'transform' }}>
      <div style={{ height: spacing.topPadding }} />
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', width: '100%', gap: 0 }}>
        {displayRows.map((row) => {
          const key = displayRowKey(row);
          if (row.type === 'solo') {
            return <React.Fragment key={key}>{renderItem(row.item, '1 1 100%')}</React.Fragment>;
          }
          return (
            <div
              key={key}
              style={{
                display: 'flex', flexDirection: 'row', alignItems: 'flex-start',
                width: '100%', gap: spacing.entryGap, marginBottom: spacing.roleGap,
              }}
            >
              {row.items.map((item) => (
                <React.Fragment key={item.targetId}>{renderItem(item, '1 1 0')}</React.Fragment>
              ))}
            </div>
          );
        })}
      </div>
      <div style={{ height: spacing.bottomPadding }} />
    </div>
  );
}

export function ScrollPreview({
  schema,
  template,
  currentY,
  columns,
  overrideMap,
  scale,
  canvasRef,
  onImageDrag,
  selectedItem,
  onItemSelect,
  onRoleReorder,
  onRoleMakeInline,
  onRoleToggleLayout,
  onAddScrollTextBlock,
  onAddEntryTextBlock,
}: ScrollPreviewProps) {
  const [textBlockDragActive, setTextBlockDragActive] = useState(false);
  const [activeInsertionZone, setActiveInsertionZone] = useState<string | null>(null);

  // ── Image-entry drag ─────────────────────────────────────────────────────
  const imageDragRef = useRef<{
    entryId: string; startX: number; startY: number;
    baseOffsetX: number; baseOffsetY: number;
  } | null>(null);
  const [liveImageDelta, setLiveImageDelta] = useState<{ entryId: string; dx: number; dy: number } | null>(null);

  function handleImagePointerDown(e: React.PointerEvent, entryId: string, baseOffsetX: number, baseOffsetY: number) {
    e.currentTarget.setPointerCapture(e.pointerId);
    imageDragRef.current = { entryId, startX: e.clientX, startY: e.clientY, baseOffsetX, baseOffsetY };
  }
  function handleImagePointerMove(e: React.PointerEvent) {
    if (!imageDragRef.current) return;
    setLiveImageDelta({ entryId: imageDragRef.current.entryId, dx: (e.clientX - imageDragRef.current.startX) / scale, dy: (e.clientY - imageDragRef.current.startY) / scale });
  }
  function handleImagePointerUp(e: React.PointerEvent) {
    if (!imageDragRef.current) return;
    const dx = (e.clientX - imageDragRef.current.startX) / scale;
    const dy = (e.clientY - imageDragRef.current.startY) / scale;
    onImageDrag?.(imageDragRef.current.entryId, Math.round(imageDragRef.current.baseOffsetX + dx), Math.round(imageDragRef.current.baseOffsetY + dy));
    imageDragRef.current = null;
    setLiveImageDelta(null);
  }

  function imageEntryTransform(entryId: string, override?: StyleOverride): React.CSSProperties {
    if (liveImageDelta?.entryId === entryId) {
      const x = (override?.offsetX ?? 0) + liveImageDelta.dx;
      const y = (override?.offsetY ?? 0) + liveImageDelta.dy;
      return { transform: `translate(${x}px, ${y}px)`, zIndex: override?.zIndex ?? 1, position: 'relative' };
    }
    return offsetTransform(override);
  }

  // ── Role block drag-and-drop ──────────────────────────────────────────────
  // The role title itself is the drag trigger: click → select, drag → reorder.
  // This avoids any overflow:hidden clipping issues from external handles.
  const [roleDragId, setRoleDragId] = useState<string | null>(null);
  const [roleDropTarget, setRoleDropTarget] = useState<{ id: string; position: 'before' | 'after' | 'inline' | 'cross-dept-error' } | null>(null);
  const [justDroppedRoleId, setJustDroppedRoleId] = useState<string | null>(null);
  const roleBlockRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const roleDragIdRef = useRef<string | null>(null);
  const roleDropTargetRef = useRef<{ id: string; position: 'before' | 'after' | 'inline' | 'cross-dept-error' } | null>(null);
  const roleTitleDragStartRef = useRef<{ roleId: string; startX: number; startY: number } | null>(null);
  const dropAnimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handleRoleTitlePointerDown(e: React.PointerEvent, roleId: string) {
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    roleTitleDragStartRef.current = { roleId, startX, startY };

    function getDeptId(rId: string): string {
      for (const dept of schema.departments) {
        if (dept.roles.some(r => (r._id || r.id) === rId)) return dept._id || dept.id || '';
      }
      return '';
    }

    function onMove(ev: PointerEvent) {
      if (Math.abs(ev.clientX - startX) > 5 || Math.abs(ev.clientY - startY) > 5) {
        if (roleDragIdRef.current !== roleId) {
          roleDragIdRef.current = roleId;
          setRoleDragId(roleId);
        }
        let found: { id: string; position: 'before' | 'after' | 'inline' | 'cross-dept-error' } | null = null;
        for (const [id, el] of roleBlockRefs.current) {
          if (id === roleId) continue;
          const rect = el.getBoundingClientRect();
          if (ev.clientX >= rect.left && ev.clientX <= rect.right && ev.clientY >= rect.top && ev.clientY <= rect.bottom) {
            if (getDeptId(roleId) !== getDeptId(id)) {
              found = { id, position: 'cross-dept-error' };
            } else {
              const pct = (ev.clientY - rect.top) / rect.height;
              found = { id, position: pct < 0.28 ? 'before' : pct > 0.72 ? 'after' : 'inline' };
            }
            break;
          }
        }
        roleDropTargetRef.current = found;
        setRoleDropTarget(found);
      }
    }

    function onUp() {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const wasDragging = !!roleDragIdRef.current;
      const target = roleDropTargetRef.current;
      roleTitleDragStartRef.current = null;
      roleDragIdRef.current = null;
      roleDropTargetRef.current = null;
      setRoleDragId(null);
      setRoleDropTarget(null);
      if (wasDragging && target && target.position !== 'cross-dept-error') {
        if (target.position === 'inline') {
          onRoleMakeInline?.(roleId);
          onRoleMakeInline?.(target.id);
        } else {
          onRoleReorder?.(roleId, target.id, target.position);
        }
        setJustDroppedRoleId(roleId);
        if (dropAnimTimerRef.current) clearTimeout(dropAnimTimerRef.current);
        dropAnimTimerRef.current = setTimeout(() => setJustDroppedRoleId(null), 450);
      } else if (!wasDragging) {
        onItemSelect?.({ id: roleId, type: 'role' });
      }
    }

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  }

  // ── Image entry renderer ─────────────────────────────────────────────────
  function renderImageEntry(
    entry: { _id?: string; id?: string; imageUrl?: string; name: string },
    entryOverride: StyleOverride | undefined,
    imgStyle: TemplateObject['imageStyle'],
  ) {
    const entryId = entry._id || entry.id || '';
    const isDragging = liveImageDelta?.entryId === entryId;
    return (
      <div
        style={{
          width: '100%',
          display: 'flex',
          justifyContent: entryOverride?.imageObjectFit === 'fill' ? 'stretch' : (imgStyle?.alignment ?? 'center'),
          margin: `${imgStyle?.marginTop ?? 20}px 0 ${imgStyle?.marginBottom ?? 0}px`,
          ...imageEntryTransform(entryId, entryOverride),
          pointerEvents: 'auto',
          cursor: isDragging ? 'grabbing' : 'grab',
          userSelect: 'none',
        }}
        onPointerDown={(e) => handleImagePointerDown(e, entryId, entryOverride?.offsetX ?? 0, entryOverride?.offsetY ?? 0)}
        onPointerMove={handleImagePointerMove}
        onPointerUp={handleImagePointerUp}
      >
        <img
          src={entry.imageUrl}
          alt={entry.name}
          draggable={false}
          style={{
            maxWidth:      entryOverride?.imageMaxWidth     ?? imgStyle?.maxWidth     ?? 200,
            maxHeight:     entryOverride?.imageMaxHeight    ?? imgStyle?.maxHeight    ?? 200,
            borderRadius:  entryOverride?.imageBorderRadius ?? imgStyle?.borderRadius ?? 0,
            opacity:       entryOverride?.imageOpacity      ?? imgStyle?.opacity      ?? 1,
            objectFit:     (entryOverride?.imageObjectFit ?? imgStyle?.objectFit ?? 'contain') as React.CSSProperties['objectFit'],
          }}
        />
      </div>
    );
  }

  // ── Scroll content ────────────────────────────────────────────────────────
  function handleScrollDragOver(e: React.DragEvent) {
    if (e.dataTransfer.types.includes('application/x-scroll-text-block')) {
      setTextBlockDragActive(true);
    }
  }
  function handleScrollDragLeave(e: React.DragEvent) {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setTextBlockDragActive(false);
      setActiveInsertionZone(null);
    }
  }
  function handleScrollDrop() {
    setTextBlockDragActive(false);
    setActiveInsertionZone(null);
  }

  const scrollContent = (
    <div
      style={{ position: 'absolute', width: '100%', top: '100%', paddingLeft: template.spacing.leftMargin ?? 0, paddingRight: template.spacing.rightMargin ?? 0, boxSizing: 'border-box', transform: `translateY(-${currentY}px)`, textAlign: 'center', willChange: 'transform' }}
      onDragOver={handleScrollDragOver}
      onDragLeave={handleScrollDragLeave}
      onDrop={handleScrollDrop}
    >
      <div style={{ height: template.spacing.topPadding }} />
      {schema.departments.map((dept, deptIdx) => {
        const deptOverride = getOverride(overrideMap, 'department', dept._id || dept.id);
        if (deptOverride?.isFixed) return null;

        return (
          <div key={deptIdx} style={{ position: 'relative', ...offsetTransform(deptOverride) }}>
            <div style={{ height: template.spacing.departmentGap }} />
            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', width: '100%', gap: 0 }}>
              {dept.roles.map((item, itemIdx) => {
                const dId = dept._id || dept.id || '';
                const itemId = (item as any)._id || item.id || '';
                const roleGap = template.spacing.roleGap;
                // zone before this item: afterIndex = itemIdx - 1
                const zoneId = `${dId}::${itemIdx - 1}`;

                // ── Text Block ─────────────────────────────────────────────
                if (isTextBlock(item)) {
                  const isSelected = selectedItem?.id === itemId && selectedItem?.type === 'text-block';
                  return (
                    <React.Fragment key={itemIdx}>
                      <InsertionZone
                        deptId={dId} afterIndex={itemIdx - 1}
                        isActive={textBlockDragActive && activeInsertionZone === zoneId}
                        dragActive={textBlockDragActive}
                        minHeight={itemIdx === 0 ? 0 : roleGap}
                        onDrop={(did, ai) => { onAddScrollTextBlock?.(did, ai); setTextBlockDragActive(false); setActiveInsertionZone(null); }}
                        onEnter={setActiveInsertionZone}
                        onLeave={() => setActiveInsertionZone(null)}
                      />
                      <div
                        style={{
                          flex: '1 1 100%',
                          padding: '12px 0',
                          pointerEvents: 'auto',
                          cursor: 'pointer',
                          outline: isSelected ? '2px dashed var(--gold-40)' : 'none',
                          outlineOffset: 4,
                          ...buildTextEffectStyle(item.styleOverride ?? {}, { projectTextColor: template.colors.entryName }),
                        }}
                        onClick={(e) => { e.stopPropagation(); onItemSelect?.({ id: itemId, type: 'text-block' }); }}
                      >
                        {item.textContent || <span style={{ opacity: 0.35, fontSize: 12, fontStyle: 'italic' }}>(empty text block)</span>}
                      </div>
                    </React.Fragment>
                  );
                }

                // ── Regular Role ───────────────────────────────────────────
                const role = item as Role;
                const roleOverride = getOverride(overrideMap, 'role', role._id || role.id);
                if (roleOverride?.isFixed) return null;
                const isInline      = role.layoutType === 'inline';
                const roleCols      = roleOverride?.columns || columns;
                const roleCharPos   = roleOverride?.characterPosition || template.layout.characterPosition;
                const titlePos      = roleOverride?.roleTitlePosition ?? template.layout.roleTitlePosition ?? 'top';
                const titleColWidth = 50;

                const roleId = role._id || role.id || '';
                const isDraggingThisRole = roleDragId === roleId;
                const isRoleSelectedBorder = selectedItem?.id === roleId && selectedItem?.type === 'role';
                const dropPos = roleDropTarget?.id === roleId ? roleDropTarget!.position : null;

                // Don't render an InsertionZone between two consecutive inline roles —
                // it has flex: '1 1 100%' which would force each inline role onto its own row.
                const prevItem = itemIdx > 0 ? dept.roles[itemIdx - 1] : null;
                const prevIsInline = prevItem && !isTextBlock(prevItem) && (prevItem as Role).layoutType === 'inline';
                const showInsertionZone = !(isInline && prevIsInline);

                return (
                  <React.Fragment key={itemIdx}>
                    {showInsertionZone && (
                      <InsertionZone
                        deptId={dId} afterIndex={itemIdx - 1}
                        isActive={textBlockDragActive && activeInsertionZone === zoneId}
                        dragActive={textBlockDragActive}
                        minHeight={itemIdx === 0 ? 0 : roleGap}
                        onDrop={(did, ai) => { onAddScrollTextBlock?.(did, ai); setTextBlockDragActive(false); setActiveInsertionZone(null); }}
                        onEnter={setActiveInsertionZone}
                        onLeave={() => setActiveInsertionZone(null)}
                      />
                    )}
                    <div
                      ref={(el) => { if (el) roleBlockRefs.current.set(roleId, el); else roleBlockRefs.current.delete(roleId); }}
                      style={{
                        flex: isInline ? '1 1 0' : '1 1 100%',
                        padding: isInline ? '0 20px' : 0,
                        ...offsetTransform(roleOverride),
                        position: 'relative',
                        border: `1px dashed ${isDraggingThisRole ? 'transparent' : isRoleSelectedBorder ? 'rgba(255,215,0,0.5)' : 'transparent'}`,
                        borderRadius: 4,
                        opacity: isDraggingThisRole ? 0.35 : 1,
                        transition: 'opacity 0.15s, border-color 0.15s',
                        animation: justDroppedRoleId === roleId ? 'sp-role-drop 0.4s ease-out' : undefined,
                      }}
                    >
                      {dropPos === 'before' && (
                        <div style={{ position: 'absolute', top: -2, left: 0, right: 0, height: 3, background: 'var(--gold-40)', borderRadius: 2, zIndex: 50, pointerEvents: 'none' }} />
                      )}
                      {dropPos === 'after' && (
                        <div style={{ position: 'absolute', bottom: -2, left: 0, right: 0, height: 3, background: 'var(--gold-40)', borderRadius: 2, zIndex: 50, pointerEvents: 'none' }} />
                      )}
                      {dropPos === 'inline' && (
                        <div style={{ position: 'absolute', inset: 0, border: '2px solid var(--gold-40)', borderRadius: 4, background: 'rgba(255,200,50,0.08)', zIndex: 50, pointerEvents: 'none' }} />
                      )}
                      {dropPos === 'cross-dept-error' && (
                        <div style={{ position: 'absolute', inset: 0, border: '2px solid rgba(255,80,80,0.75)', borderRadius: 4, background: 'rgba(255,50,50,0.08)', zIndex: 50, pointerEvents: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <span style={{ color: 'rgba(255,120,120,0.95)', fontSize: 11, fontFamily: 'monospace', background: 'rgba(0,0,0,0.65)', padding: '2px 8px', borderRadius: 3 }}>Same dept only</span>
                        </div>
                      )}
                      {(() => {
                        const isRoleSelected = selectedItem?.id === roleId && selectedItem?.type === 'role';
                        const colGap = template.spacing.titleEntryGap ?? template.spacing.entryGap;

                        const baseTitleStyle: React.CSSProperties = {
                          pointerEvents: 'auto',
                          cursor: isDraggingThisRole ? 'grabbing' : 'grab',
                          outline: isRoleSelected ? '2px dashed var(--gold-40)' : 'none',
                          outlineOffset: 4,
                          userSelect: 'none',
                          ...buildTextEffectStyle({ ...template.fonts.roleTitle, ...roleOverride }, {
                            projectTextColor: template.colors.roleTitle
                          }),
                        };

                        const renderEntryRow = (entry: typeof role.entries[0], idx: number, alignLeft: boolean) => {
                          // entry-level text block
                          if (isTextBlock(entry)) {
                            const blockId = (entry as any)._id || entry.id || '';
                            const isSelected = selectedItem?.id === blockId && selectedItem?.type === 'text-block';
                            return (
                              <div key={idx} style={{ flex: '1 1 100%', padding: '8px 0', pointerEvents: 'auto', cursor: 'pointer', outline: isSelected ? '2px dashed var(--gold-40)' : 'none', outlineOffset: 4, ...buildTextEffectStyle({ ...template.fonts.entryName, ...(entry as any).styleOverride ?? {} }, { projectTextColor: template.colors.entryName }) }}
                                onClick={(e) => { e.stopPropagation(); onItemSelect?.({ id: blockId, type: 'text-block' }); }}>
                                {(entry as any).textContent || <span style={{ opacity: 0.35, fontStyle: 'italic' }}>(empty text block)</span>}
                              </div>
                            );
                          }

                          const entryOverride = getOverride(overrideMap, 'entry', entry._id || entry.id);
                          if (entryOverride?.isFixed) return null;
                          const realEntries = role.entries.filter(e => !isTextBlock(e));
                          const realIdx = realEntries.indexOf(entry as any);
                          const isLastInRow = (realIdx + 1) % roleCols === 0 || (realIdx + 1) === realEntries.length;

                          if ((entry as any).type === 'image' && (entry as any).imageUrl) {
                            return (
                              <React.Fragment key={idx}>
                                {renderImageEntry(entry, entryOverride, template.imageStyle)}
                                {isLastInRow && <div style={{ width: '100%', height: template.spacing.entryGap }} />}
                              </React.Fragment>
                            );
                          }

                          const charStyle: React.CSSProperties = {
                            ...buildTextEffectStyle({
                              ...(template.fonts.characterName || template.fonts.entryName), ...entryOverride
                            }, { projectTextColor: template.colors.characterName }),
                          };

                          const textNode = (
                            <div style={{
                              display: 'flex', alignItems: 'baseline',
                              justifyContent: alignLeft ? 'flex-start' : 'center',
                              gap: 12,
                              ...buildTextEffectStyle({ ...template.fonts.entryName, ...entryOverride }, { projectTextColor: template.colors.entryName }),
                            }}>
                              {roleCharPos === 'left' && entry.characterName && <span style={charStyle}>{entry.characterName}</span>}
                              <span>{entry.name}</span>
                              {roleCharPos !== 'left' && entry.characterName && <span style={charStyle}>{entry.characterName}</span>}
                            </div>
                          );

                          const entryId = entry._id || entry.id || '';
                          const isEntrySelected = selectedItem?.id === entryId && selectedItem?.type === 'entry';
                          return (
                            <React.Fragment key={idx}>
                              <div
                                style={{ width: roleCols > 1 ? `calc(${100 / roleCols}% - ${template.spacing.entryGap}px)` : '100%', height: template.spacing.lineHeight, lineHeight: `${template.spacing.lineHeight}px`, marginRight: roleCols > 1 && !isLastInRow ? template.spacing.entryGap : 0, pointerEvents: 'auto', cursor: 'pointer', outline: isEntrySelected ? '2px dashed var(--gold-40)' : 'none', outlineOffset: 4, ...offsetTransform(entryOverride) }}
                                onClick={(e) => { e.stopPropagation(); onItemSelect?.({ id: entryId, type: 'entry' }); }}
                              >
                                {textNode}
                              </div>
                              {isLastInRow && <div style={{ width: '100%', height: template.spacing.entryGap }} />}
                            </React.Fragment>
                          );
                        };

                        if (titlePos === 'left') {
                          return (
                            <div style={{ display: 'flex', flexDirection: 'row', alignItems: 'flex-start', width: '100%', textAlign: 'left' }}>
                              <div style={{ width: `${titleColWidth}%`, flexShrink: 0, paddingRight: colGap, boxSizing: 'border-box' }}>
                                {role.title ? (
                                  <div style={{ ...baseTitleStyle, textAlign: 'right' }}
                                    onPointerDown={(e) => handleRoleTitlePointerDown(e, roleId)}
                                    onDoubleClick={(e) => { e.stopPropagation(); onRoleToggleLayout?.(roleId); }}>
                                    {role.title}
                                  </div>
                                ) : (
                                  <div style={{ height: 18, display: 'flex', justifyContent: 'flex-start', alignItems: 'center', pointerEvents: 'auto', cursor: isDraggingThisRole ? 'grabbing' : 'grab', color: 'rgba(255,215,0,0.35)', fontSize: 10, userSelect: 'none', letterSpacing: 3 }}
                                    onPointerDown={(e) => handleRoleTitlePointerDown(e, roleId)}>
                                    ⠿⠿
                                  </div>
                                )}
                              </div>
                              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-start', alignContent: 'flex-start', textAlign: 'left' }}>
                                {role.entries.map((entry, idx) => renderEntryRow(entry, idx, true))}
                              </div>
                            </div>
                          );
                        }

                        return (
                          <>
                            {role.title ? (
                              <div style={{ ...baseTitleStyle, height: template.spacing.lineHeight, marginBottom: colGap }}
                                onPointerDown={(e) => handleRoleTitlePointerDown(e, roleId)}
                                onDoubleClick={(e) => { e.stopPropagation(); onRoleToggleLayout?.(roleId); }}>
                                {role.title}
                              </div>
                            ) : (
                              <div style={{ height: 18, display: 'flex', justifyContent: 'center', alignItems: 'center', pointerEvents: 'auto', cursor: isDraggingThisRole ? 'grabbing' : 'grab', color: 'rgba(255,215,0,0.35)', fontSize: 10, userSelect: 'none', letterSpacing: 3 }}
                                onPointerDown={(e) => handleRoleTitlePointerDown(e, roleId)}>
                                ⠿⠿
                              </div>
                            )}
                            <InsertionZone
                              deptId={roleId} afterIndex={-1}
                              isActive={textBlockDragActive && activeInsertionZone === `${roleId}::-1`}
                              dragActive={textBlockDragActive}
                              minHeight={0}
                              onDrop={(_rid, ai) => { onAddEntryTextBlock?.(roleId, ai); setTextBlockDragActive(false); setActiveInsertionZone(null); }}
                              onEnter={setActiveInsertionZone}
                              onLeave={() => setActiveInsertionZone(null)}
                            />
                            <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', maxWidth: roleCols > 1 ? '85%' : '100%', margin: '0 auto' }}>
                              {role.entries.map((entry, idx) => renderEntryRow(entry, idx, false))}
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  </React.Fragment>
                );
              })}
              <InsertionZone
                deptId={dept._id || dept.id || ''} afterIndex={dept.roles.length - 1}
                isActive={textBlockDragActive && activeInsertionZone === `${dept._id || dept.id || ''}::${dept.roles.length - 1}`}
                dragActive={textBlockDragActive}
                minHeight={dept.roles.length === 0 ? 0 : template.spacing.roleGap}
                onDrop={(did, ai) => { onAddScrollTextBlock?.(did, ai); setTextBlockDragActive(false); setActiveInsertionZone(null); }}
                onEnter={setActiveInsertionZone}
                onLeave={() => setActiveInsertionZone(null)}
              />
            </div>
          </div>
        );
      })}
      <div style={{ height: template.spacing.bottomPadding }} />
    </div>
  )


  // ── Fixed-element overlay (isFixed StyleOverride only) ────────────────────
  const overlayNodes: React.ReactNode[] = [];
  schema.departments.forEach((dept) => {
    const deptOverride = getOverride(overrideMap, 'department', dept._id || dept.id);
    const deptId = dept._id || dept.id || '';

    if (deptOverride?.isFixed) {
      overlayNodes.push(
        <div key={`fixed-dept-${deptId}`} style={fixedAnchorStyle(deptOverride)}>
          <div style={{ 
            ...buildTextEffectStyle({ ...template.fonts.departmentHeader,  ...deptOverride }, { projectTextColor: template.colors.departmentHeader }) 
          }}>
            {dept.name}
          </div>
        </div>
      );
    }

    dept.roles.forEach((item) => {
      if (isTextBlock(item as any)) return;
      const role = item as Role;
      const roleOverride = getOverride(overrideMap, 'role', role._id || role.id);
      const roleId = role._id || role.id || '';

      if (roleOverride?.isFixed) {
        overlayNodes.push(
          <div key={`fixed-role-${roleId}`} style={fixedAnchorStyle(roleOverride)}>
            <div style={{

              ...buildTextEffectStyle({ ...template.fonts.roleTitle,  ...roleOverride }, { projectTextColor: template.colors.roleTitle })
            }}>
              {role.title}
            </div>
          </div>
        );
      }

      role.entries.forEach((entry) => {
        if (isTextBlock(entry as any)) return;
        const ce = entry as import('../../types/credit.types').CreditEntry;
        const entryOverride = getOverride(overrideMap, 'entry', ce._id || ce.id);
        const entryId = ce._id || ce.id || '';

        if (!entryOverride?.isFixed) return;
        const textNode = <div style={{

                            ...buildTextEffectStyle({ ...template.fonts.entryName,  ...entryOverride }, { projectTextColor: template.colors.entryName }) 
                          }}>
                            {ce.name}
                          </div>;
        overlayNodes.push(
          <div key={`fixed-entry-${entryId}`} style={fixedAnchorStyle(entryOverride)}>
            {ce.type === 'image' && ce.imageUrl
              ? renderImageEntry(ce, entryOverride, template.imageStyle)
              : textNode}
          </div>
        );
      });
    });
  });

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: FREE_EL_KEYFRAMES }} />
      {scrollContent}
      {overlayNodes.length > 0 && (
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {overlayNodes}
        </div>
      )}
    </>
  );
}

// ── ScrollContentPreview ──────────────────────────────────────────────────────
// Unified component: switches between ManifestScrollContent (when renderManifest
// is defined) and ScrollPreview (full schema mode). Use this everywhere instead
// of branching between the two manually.

export interface ScrollContentPreviewProps {
  schema: CreditSchema;
  template: TemplateObject;
  currentY: number;
  columns: number;
  overrideMap: OverrideMap;
  renderManifest?: ManifestItem[];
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

export function ScrollContentPreview(props: ScrollContentPreviewProps) {
  const dummyCanvasRef = useRef<HTMLDivElement>(null);

  if (props.renderManifest !== undefined) {
    return (
      <ManifestScrollContent
        schema={props.schema}
        template={props.template}
        currentY={props.currentY}
        renderManifest={props.renderManifest}
        overrideMap={props.overrideMap}
        columns={props.columns}
        selectedItem={props.selectedItem}
        onItemSelect={props.onItemSelect}
      />
    );
  }

  return (
    <ScrollPreview
      schema={props.schema}
      template={props.template}
      currentY={props.currentY}
      columns={props.columns}
      overrideMap={props.overrideMap}
      scale={props.scale ?? 1}
      canvasRef={props.canvasRef ?? dummyCanvasRef}
      selectedItem={props.selectedItem}
      onImageDrag={props.onImageDrag}
      onItemSelect={props.onItemSelect}
      onRoleReorder={props.onRoleReorder}
      onRoleMakeInline={props.onRoleMakeInline}
      onRoleToggleLayout={props.onRoleToggleLayout}
      onAddScrollTextBlock={props.onAddScrollTextBlock}
      onAddEntryTextBlock={props.onAddEntryTextBlock}
    />
  );
}
