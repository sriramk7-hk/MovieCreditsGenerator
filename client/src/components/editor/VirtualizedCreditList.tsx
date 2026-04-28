'use client';

import React, { useEffect, useRef, useCallback, useState, useMemo } from 'react';
import type { CreditSchema, Department, Role, CreditEntry } from '../../types/credit.types';
import { useCreditsStore } from '../../store/creditsStore';
import { Badge } from '@/components/ui/badge';

import { useProjectStore } from '../../store/projectStore';

// ---- Flatten schema into a typed flat item list ----
type FlatItem =
  | { type: 'dept'; dept: Department }
  | { type: 'role'; role: Role }
  | { type: 'entry'; entry: CreditEntry };

function flattenSchema(schema: CreditSchema): FlatItem[] {
  const items: FlatItem[] = [];
  for (const dept of schema.departments) {
    items.push({ type: 'dept', dept });
    for (const role of dept.roles) {
      items.push({ type: 'role', role });
      for (const entry of role.entries) {
        items.push({ type: 'entry', entry });
      }
    }
  }
  return items;
}

const ITEM_HEIGHTS: Record<FlatItem['type'], number> = { dept: 56, role: 40, entry: 44 };

function getItemHeight(type: FlatItem['type']) {
  return ITEM_HEIGHTS[type];
}

// ---- Simple custom windowing (no react-window dependency) ----
function useVirtualWindow(itemCount: number, heights: number[], containerHeight: number, scrollTop: number) {
  let startIndex = 0;
  let offset = 0;
  let cumulative = 0;

  for (let i = 0; i < itemCount; i++) {
    if (cumulative + heights[i] > scrollTop) { startIndex = i; offset = cumulative; break; }
    cumulative += heights[i];
  }

  let endIndex = startIndex;
  let visible = 0;
  while (endIndex < itemCount && visible < containerHeight + 200) {
    visible += heights[endIndex];
    endIndex++;
  }
  endIndex = Math.min(endIndex + 5, itemCount);

  const totalHeight = heights.reduce((a, b) => a + b, 0);
  return { startIndex, endIndex, offset, totalHeight };
}

// ---- Row Components ----
function DeptRow({ dept, isSelected, hasOverride, onSelect }: { dept: Department; isSelected: boolean; hasOverride: boolean; onSelect: (id: string, type: 'dept') => void }) {
  return (
    <div
      onClick={() => onSelect(dept._id || dept.id, 'dept')}
      style={{
        pointerEvents: "none",
        height: 56, display: 'flex', alignItems: 'center', padding: '0 20px',
        borderBottom: '1px solid var(--border-subtle)',
        cursor: 'pointer',
        background: isSelected ? 'var(--gold-glow)' : 'rgba(201,168,76,0.04)',
        borderLeft: isSelected ? '2px solid var(--gold-30)' : '2px solid transparent',
        transition: 'all 120ms cubic-bezier(0.4, 0, 0.2, 1)',
      }}
    >
      <span style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.12em', color: 'var(--gold-40)', marginRight: 8 }}>Dept</span>
      <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--gold-20)', letterSpacing: '0.04em' }}>{dept.name}</span>
      <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-muted)' }}>Order {dept.order}</span>
      {hasOverride && (
        <span style={{ marginLeft: 8, fontSize: 10, color: 'var(--gold-40)' }}>✦</span>
      )}
    </div>
  );
}

function RoleRow({ role, isSelected, hasOverride, onSelect }: { role: Role; isSelected: boolean; hasOverride: boolean; onSelect: (id: string, type: 'role') => void }) {
  return (
    <div
      onClick={() => onSelect(role._id || role.id, 'role')}
      style={{
        height: 40, display: 'flex', alignItems: 'center', paddingLeft: 40, paddingRight: 20,
        borderBottom: '1px solid var(--border-dim)',
        cursor: 'pointer',
        background: isSelected ? 'var(--gold-glow)' : 'transparent',
        borderLeft: isSelected ? '2px solid var(--gold-30)' : '2px solid transparent',
        transition: 'all 120ms cubic-bezier(0.4, 0, 0.2, 1)',
      }}
    >
      <span style={{ fontSize: 12, color: 'var(--text-secondary)', fontStyle: 'italic' }}>{role.title}</span>
      <span style={{ marginLeft: 'auto', fontSize: 10, color: 'var(--text-muted)' }}>{role.entries.length} {role.entries.length === 1 ? 'entry' : 'entries'}</span>
      {hasOverride && (
        <span style={{ marginLeft: 8, fontSize: 10, color: 'var(--gold-40)' }}>✦</span>
      )}
    </div>
  );
}

function EntryRow({ entry, isSelected, hasOverride, onSelect }: { entry: CreditEntry; isSelected: boolean; hasOverride: boolean; onSelect: (id: string) => void }) {
  return (
    <div
      onClick={() => onSelect(entry._id || entry.id)}
      style={{
        height: 44, display: 'flex', alignItems: 'center', paddingLeft: 60, paddingRight: 20,
        borderBottom: '1px solid var(--border-dim)',
        cursor: 'pointer',
        background: isSelected ? 'var(--gold-glow)' : 'transparent',
        borderLeft: isSelected ? '2px solid var(--gold-30)' : '2px solid transparent',
        transition: 'all 120ms cubic-bezier(0.4, 0, 0.2, 1)',
      }}
    >
      <span style={{
        fontSize: 14,
        color: hasOverride ? 'var(--gold-30)' : 'var(--text-primary)',
        fontWeight: hasOverride ? 700 : 400,
      }}>
        {entry.name}
      </span>
      {entry.note && <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--text-muted)' }}>({entry.note})</span>}
      {entry.flagged && (
        <span style={{ marginLeft: 'auto' }}>
          <Badge variant="warning" className="text-[10px]">⚠ Flagged</Badge>
        </span>
      )}
      {!entry.flagged && hasOverride && (
        <span style={{ marginLeft: 'auto', fontSize: 10, color: 'var(--gold-40)' }}>✦</span>
      )}
    </div>
  );
}

// ---- Main Component ----
interface VirtualizedCreditListProps { schema: CreditSchema }

export function VirtualizedCreditList({ schema }: VirtualizedCreditListProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerHeight, setContainerHeight] = useState(600);
  const [scrollTop, setScrollTop] = useState(0);
  const selectedItem = useCreditsStore((s) => s.selectedItem);
  const setSelectedItem = useCreditsStore((s) => s.setSelectedItem);

  const { project, activeVideoId } = useProjectStore();
  const activeVideo = project?.videos?.find(v => (v._id || v.id) === activeVideoId);

  const checkOverride = useCallback((id: string, type: 'department' | 'role' | 'entry') => {
    if (!activeVideo) return false;
    const arrayName = `${type}Overrides` as keyof typeof activeVideo;
    const overridesArray = activeVideo[arrayName] as any[];
    return !!overridesArray?.find((o: any) => o.targetId === id);
  }, [activeVideo]);

  const handleSelect = (id: string, type: 'entry' | 'role' | 'dept') => {
    if (selectedItem?.id === id && selectedItem?.type === type) {
      setSelectedItem(null);
    } else {
      setSelectedItem({ id, type });
    }
  };

  const items = useMemo(() => flattenSchema(schema), [schema]);
  const heights = useMemo(() => items.map((item) => getItemHeight(item.type)), [items]);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => setContainerHeight(entries[0].contentRect.height));
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const { startIndex, endIndex, offset, totalHeight } = useVirtualWindow(items.length, heights, containerHeight, scrollTop);

  const onScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  return (
    <div ref={containerRef} style={{ flex: 1, height: '100%', overflow: 'hidden' }}>
      <div className="scroll-area" style={{ overflowY: 'auto', overflowX: 'hidden', height: containerHeight }} onScroll={onScroll}>
        <div style={{ height: totalHeight, position: 'relative' }}>
          <div style={{ position: 'absolute', width: '100%', top: offset }}>
            {items.slice(startIndex, endIndex).map((item, i) => {
              const actualIndex = startIndex + i;
              return (
                <div key={actualIndex}>
                  {item.type === 'dept' && (
                    <DeptRow
                      dept={item.dept}
                      isSelected={(item.dept._id || item.dept.id) === selectedItem?.id && selectedItem?.type === 'dept'}
                      hasOverride={checkOverride(item.dept._id || item.dept.id, 'department')}
                      onSelect={handleSelect}
                    />
                  )}
                  {item.type === 'role' && (
                    <RoleRow
                      role={item.role}
                      isSelected={(item.role._id || item.role.id) === selectedItem?.id && selectedItem?.type === 'role'}
                      hasOverride={checkOverride(item.role._id || item.role.id, 'role')}
                      onSelect={handleSelect}
                    />
                  )}
                  {item.type === 'entry' && (
                    <EntryRow
                      entry={item.entry}
                      isSelected={(item.entry._id || item.entry.id) === selectedItem?.id && selectedItem?.type === 'entry'}
                      hasOverride={checkOverride(item.entry._id || item.entry.id, 'entry')}
                      onSelect={(id) => handleSelect(id, 'entry')}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
