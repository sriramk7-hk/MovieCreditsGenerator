'use client';

import React, { useEffect, useRef, useCallback, useState, useMemo } from 'react';
import type { CreditSchema, Department, Role, CreditEntry, ScrollTextBlock } from '../../types/credit.types';
import { isTextBlock } from '../../types/credit.types';
import { useCreditsStore } from '../../store/creditsStore';
import { Badge } from '@/components/ui/badge';
import { FadedInput } from '@/components/ui/faded-input';

import { useProjectStore } from '../../store/projectStore';
import { Plus, X, ChevronDown } from "lucide-react"

// ---- Flatten schema into a typed flat item list ----
type FlatItem =
  | { type: 'dept'; dept: Department }
  | { type: 'role'; role: Role }
  | { type: 'text-block'; block: ScrollTextBlock }
  | { type: 'entry'; entry: CreditEntry };

function flattenSchema(schema: CreditSchema, expandedDepts: Set<string>, expandedRoles: Set<string>): FlatItem[] {
  const items: FlatItem[] = [];
  for (const dept of schema.departments) {
    items.push({ type: 'dept', dept });
    if (!expandedDepts.has(dept._id || dept.id)) continue;
    for (const item of dept.roles) {
      if (isTextBlock(item)) {
        items.push({ type: 'text-block', block: item });
        continue;
      }
      const role = item as Role;
      items.push({ type: 'role', role });
      if (!expandedRoles.has(role._id || role.id)) continue;
      for (const e of role.entries) {
        if (isTextBlock(e as any)) {
          items.push({ type: 'text-block', block: e as unknown as ScrollTextBlock });
        } else {
          items.push({ type: 'entry', entry: e as CreditEntry });
        }
      }
    }
  }
  return items;
}

const ITEM_HEIGHTS: Record<FlatItem['type'], number> = { dept: 56, role: 40, 'text-block': 40, entry: 58 };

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
function DeptRow({ dept, isSelected, isExpanded, hasOverride, onSelect, onAddRole, onDelete, onMove, onToggle }: {
  dept: Department; isSelected: boolean; isExpanded: boolean; hasOverride: boolean;
  onSelect: (id: string, type: 'dept') => void;
  onAddRole: (deptId: string) => void;
  onDelete: (deptId: string) => void;
  onMove: (draggedId: string, targetId: string, type: 'dept') => void;
  onToggle: (id: string) => void;
}) {
  const id = dept._id || dept.id;
  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', JSON.stringify({ id, type: 'dept' }));
        e.dataTransfer.effectAllowed = 'move';
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
      }}
      onDrop={(e) => {
        e.preventDefault();
        const data = JSON.parse(e.dataTransfer.getData('text/plain'));
        if (data.type === 'dept') {
          onMove(data.id, id, 'dept');
        }
      }}
      onClick={() => onSelect(id, 'dept')}
      style={{
        height: 56, display: 'flex', alignItems: 'center', padding: '0 20px',
        borderBottom: '1px solid var(--border-subtle)',
        cursor: 'grab',
        background: isSelected ? 'var(--gold-glow)' : 'rgba(201,168,76,0.04)',
        borderLeft: isSelected ? '2px solid var(--gold-30)' : '2px solid transparent',
        transition: 'all 120ms cubic-bezier(0.4, 0, 0.2, 1)',
      }}
    >
      <button
        onClick={(e) => { e.stopPropagation(); onToggle(id); }}
        style={{
          background: 'transparent', border: 'none', cursor: 'pointer',
          padding: '2px 4px', marginRight: 6, color: 'var(--gold-40)', flexShrink: 0,
          display: 'flex', alignItems: 'center',
          transform: isExpanded ? 'rotate(0deg)' : 'rotate(-90deg)',
          transition: 'transform 150ms ease',
        }}
      >
        <ChevronDown size={14} />
      </button>
      <span style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.1em', color: 'var(--gold-40)', marginRight: 8, flexShrink: 0 }}>Dept</span>
      <FadedInput
        value={dept.name}
        onChange={(e) => useCreditsStore.getState().updateDepartmentName(id, e.target.value)}
        onClick={(e) => e.stopPropagation()}
        placeholder="Department Name"
        wrapperStyle={{ flex: 1, minWidth: 0 }}
        inputStyle={{ fontSize: 15, fontWeight: 600, color: 'var(--gold-20)', letterSpacing: '0.04em', background: 'transparent', border: 'none', outline: 'none', width: '100%' }}
      />
      {!isExpanded && (
        <span style={{ fontSize: 10, color: 'var(--text-muted)', flexShrink: 0, marginLeft: 8 }}>
          {dept.roles.filter(r => !isTextBlock(r)).length} {dept.roles.filter(r => !isTextBlock(r)).length === 1 ? 'role' : 'roles'}
        </span>
      )}
      <span style={{ marginLeft: isExpanded ? 'auto' : 8, fontSize: 11, color: 'var(--text-muted)', flexShrink: 0 }}>Order {dept.order}</span>

      <div style={{ display: 'flex', gap: 4, marginLeft: 16, alignItems: 'center' }} onClick={e => e.stopPropagation()}>
        {hasOverride && <span style={{ fontSize: 10, color: 'var(--gold-40)', marginRight: 4 }}>✦</span>}
        <button onClick={() => onAddRole(id)} style={{ padding: '4px 8px', fontSize: 12, background: 'transparent', border: 'none', borderRadius: 'var(--r-xs)', color: 'var(--text-primary)', cursor: 'pointer' }}><Plus size={16} /></button>
        <button onClick={() => onDelete(id)} style={{ padding: '4px 8px', fontSize: 12, background: 'transparent', border: 'none', color: 'var(--error)', cursor: 'pointer' }}><X size={16} /></button>
      </div>
    </div>
  );
}

function RoleRow({ role, isSelected, isExpanded, hasOverride, onSelect, onAddEntry, onDelete, onMove, onToggle }: {
  role: Role; isSelected: boolean; isExpanded: boolean; hasOverride: boolean;
  onSelect: (id: string, type: 'role') => void;
  onAddEntry: (roleId: string) => void;
  onDelete: (roleId: string) => void;
  onMove: (draggedId: string, targetId: string, type: 'role') => void;
  onToggle: (id: string) => void;
}) {
  const id = role._id || role.id;
  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', JSON.stringify({ id, type: 'role' }));
        e.dataTransfer.effectAllowed = 'move';
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
      }}
      onDrop={(e) => {
        e.preventDefault();
        const data = JSON.parse(e.dataTransfer.getData('text/plain'));
        if (data.type === 'role') {
          onMove(data.id, id, 'role');
        }
      }}
      onClick={() => onSelect(id, 'role')}
      style={{
        height: 40, display: 'flex', alignItems: 'center', paddingLeft: 20, paddingRight: 20,
        borderBottom: '1px solid var(--border-dim)',
        cursor: 'grab',
        background: isSelected ? 'var(--gold-glow)' : 'transparent',
        borderLeft: isSelected ? '2px solid var(--gold-30)' : '2px solid transparent',
        transition: 'all 120ms cubic-bezier(0.4, 0, 0.2, 1)',
      }}
    >
      <button
        onClick={(e) => { e.stopPropagation(); onToggle(id); }}
        style={{
          background: 'transparent', border: 'none', cursor: 'pointer',
          padding: '2px 4px', marginRight: 6, marginLeft: 20, color: 'var(--text-muted)', flexShrink: 0,
          display: 'flex', alignItems: 'center',
          transform: isExpanded ? 'rotate(0deg)' : 'rotate(-90deg)',
          transition: 'transform 150ms ease',
        }}
      >
        <ChevronDown size={12} />
      </button>
      {role.entries.some(e => !isTextBlock(e as any) && (e as any).type === 'image') ? (
        <span style={{ flex: 1, minWidth: 0, fontSize: 11, color: 'var(--text-muted)', fontStyle: 'italic' }}>Image block</span>
      ) : (
        <FadedInput
          value={role.title}
          onChange={(e) => useCreditsStore.getState().updateRoleTitle(id, e.target.value)}
          onClick={(e) => e.stopPropagation()}
          placeholder="Role Title (e.g. Director)"
          wrapperStyle={{ flex: 1, minWidth: 0 }}
          inputStyle={{ fontSize: 12, color: 'var(--text-secondary)', fontStyle: 'italic', background: 'transparent', border: 'none', outline: 'none', width: '100%' }}
        />
      )}
      <span style={{ marginLeft: 'auto', fontSize: 10, color: 'var(--text-muted)', flexShrink: 0 }}>
        {role.entries.filter(e => !isTextBlock(e as any)).length} {role.entries.filter(e => !isTextBlock(e as any)).length === 1 ? 'entry' : 'entries'}
      </span>

      <div style={{ display: 'flex', gap: 4, marginLeft: 16, alignItems: 'center' }} onClick={e => e.stopPropagation()}>
        {hasOverride && <span style={{ fontSize: 10, color: 'var(--gold-40)', marginRight: 4 }}>✦</span>}
        <button onClick={() => onAddEntry(id)} style={{ padding: '2px 6px', fontSize: 11, background: 'transparent', border: 'none', borderRadius: 'var(--r-xs)', color: 'var(--text-primary)', cursor: 'pointer' }}><Plus size={16} /></button>
        <button onClick={() => onDelete(id)} style={{ padding: '2px 6px', fontSize: 11, background: 'transparent', border: 'none', color: 'var(--error)', cursor: 'pointer' }}><X size={16} /></button>
      </div>
    </div>
  );
}

function TextBlockRow({ block, isSelected, onSelect, onDelete }: {
  block: ScrollTextBlock; isSelected: boolean;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const id = block._id || block.id;
  return (
    <div
      onClick={() => onSelect(id)}
      style={{
        height: 40, display: 'flex', alignItems: 'center', paddingLeft: 40, paddingRight: 20,
        borderBottom: '1px solid var(--border-dim)',
        cursor: 'pointer',
        background: isSelected ? 'var(--gold-glow)' : 'transparent',
        borderLeft: isSelected ? '2px solid var(--gold-30)' : '2px solid transparent',
        transition: 'all 120ms cubic-bezier(0.4, 0, 0.2, 1)',
      }}
    >
      <span style={{ fontSize: 12, color: 'var(--gold-40)', marginRight: 8, flexShrink: 0 }}>¶</span>
      <span style={{ flex: 1, minWidth: 0, fontSize: 12, color: 'var(--text-secondary)', fontStyle: 'italic', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {block.textContent || 'Text Block'}
      </span>
      <button
        onClick={(e) => { e.stopPropagation(); onDelete(id); }}
        style={{ padding: '2px 6px', fontSize: 11, background: 'transparent', border: 'none', color: 'var(--error)', cursor: 'pointer', flexShrink: 0 }}
      ><X size={14} /></button>
    </div>
  );
}

function EntryRow({ entry, isSelected, hasOverride, onSelect, onDelete, onMove }: { entry: CreditEntry; isSelected: boolean; hasOverride: boolean; onSelect: (id: string) => void; onDelete: (entryId: string) => void; onMove: (draggedId: string, targetId: string, type: 'entry') => void }) {
  return (
    <div
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', JSON.stringify({ id: entry._id || entry.id, type: 'entry' }));
        e.dataTransfer.effectAllowed = 'move';
      }}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
      }}
      onDrop={(e) => {
        e.preventDefault();
        const data = JSON.parse(e.dataTransfer.getData('text/plain'));
        if (data.type === 'entry') {
          onMove(data.id, entry._id || entry.id, 'entry');
        }
      }}
      onClick={() => onSelect(entry._id || entry.id)}
      style={{
        height: 58, display: 'flex', alignItems: 'center', paddingLeft: 60, paddingRight: 20,
        borderBottom: '1px solid var(--border-dim)',
        cursor: 'grab',
        background: isSelected ? 'var(--gold-glow)' : 'transparent',
        borderLeft: isSelected ? '2px solid var(--gold-30)' : '2px solid transparent',
        transition: 'all 120ms cubic-bezier(0.4, 0, 0.2, 1)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {entry.type === 'image' && (
          entry.imageUrl ? (
            <img
              src={entry.imageUrl}
              alt="preview"
              style={{ width: 32, height: 32, objectFit: 'contain', borderRadius: 3, border: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.05)', flexShrink: 0 }}
              onError={(e) => { (e.target as HTMLImageElement).style.opacity = '0.2'; }}
            />
          ) : (
            <div style={{ width: 32, height: 32, borderRadius: 3, border: '1px dashed var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, flexShrink: 0 }}>🖼️</div>
          )
        )}
        <div className='flex-column justify-items-start'>
          <FadedInput
            value={entry.name}
            onChange={(e) => useCreditsStore.getState().updateEntryName(entry._id || entry.id, e.target.value)}
            onClick={(e) => e.stopPropagation()}
            placeholder={entry.type === 'image' ? 'Image label' : 'Actor Name'}
            wrapperStyle={{ width: entry.type === 'image' ? '120px' : '150px' }}
            inputStyle={{
              fontSize: 14,
              color: hasOverride ? 'var(--gold-30)' : 'var(--text-primary)',
              fontWeight: hasOverride ? 700 : 400,
              background: 'transparent', border: 'none', outline: 'none',
              width: '100%', paddingBottom: '3px',
            }}
          />
          {entry.type !== 'image' && (
            <FadedInput
              value={entry.characterName || ''}
              onChange={(e) => useCreditsStore.getState().updateEntryCharacterName(entry._id || entry.id, e.target.value)}
              onClick={(e) => e.stopPropagation()}
              placeholder="Character (optional)"
              wrapperStyle={{ width: '150px' }}
              inputStyle={{
                fontSize: 13,
                color: 'var(--text-secondary)',
                fontStyle: 'italic',
                background: 'transparent', border: 'none', outline: 'none',
                width: '100%',
              }}
            />
          )}
        </div>
      </div>
      {entry.note && <span style={{ marginLeft: 8, fontSize: 11, color: 'var(--text-muted)' }}>({entry.note})</span>}

      <div style={{ display: 'flex', gap: 4, marginLeft: 'auto', alignItems: 'center' }} onClick={e => e.stopPropagation()}>
        {entry.flagged && <Badge variant="warning" className="text-[10px] mr-2">⚠ Flagged</Badge>}
        {!entry.flagged && hasOverride && <span style={{ fontSize: 10, color: 'var(--gold-40)', marginRight: 4 }}>✦</span>}
        <button onClick={() => onDelete(entry._id || entry.id)} style={{ padding: '2px 6px', fontSize: 11, background: 'transparent', border: 'none', color: 'var(--error)', cursor: 'pointer' }}><X size={16} /></button>
      </div>
    </div>
  );
}

// ---- Main Component ----
interface VirtualizedCreditListProps { schema: CreditSchema }

export function VirtualizedCreditList({ schema }: VirtualizedCreditListProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerHeight, setContainerHeight] = useState(600);
  const [scrollTop, setScrollTop] = useState(0);

  // All depts and roles start collapsed on mount (empty sets = nothing expanded)
  const [expandedDepts, setExpandedDepts] = useState<Set<string>>(() => new Set());
  const [expandedRoles, setExpandedRoles] = useState<Set<string>>(() => new Set());

  const selectedItem = useCreditsStore((s) => s.selectedItem);
  const setSelectedItem = useCreditsStore((s) => s.setSelectedItem);

  const addEntry = useCreditsStore((s) => s.addEntry);
  const deleteEntry = useCreditsStore((s) => s.deleteEntry);
  const addRole = useCreditsStore((s) => s.addRole);
  const deleteRole = useCreditsStore((s) => s.deleteRole);
  const addDepartment = useCreditsStore((s) => s.addDepartment);
  const deleteDepartment = useCreditsStore((s) => s.deleteDepartment);
  const deleteScrollTextBlock = useCreditsStore((s) => s.deleteScrollTextBlock);

  const moveItem = useCreditsStore((s) => s.moveItem);

  const { project, activeVideoId } = useProjectStore();
  const activeVideo = project?.videos?.find(v => (v._id || v.id) === activeVideoId);

  const toggleDept = useCallback((id: string) => {
    setExpandedDepts(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const toggleRole = useCallback((id: string) => {
    setExpandedRoles(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const checkOverride = useCallback((id: string, type: 'department' | 'role' | 'entry') => {
    if (!activeVideo) return false;
    const arrayName = `${type}Overrides` as keyof typeof activeVideo;
    const overridesArray = activeVideo[arrayName] as any[];
    return !!overridesArray?.find((o: any) => o.targetId === id);
  }, [activeVideo]);

  const handleSelect = (id: string, type: 'entry' | 'role' | 'dept' | 'text-block') => {
    if (selectedItem?.id === id && selectedItem?.type === type) {
      setSelectedItem(null);
    } else {
      setSelectedItem({ id, type });
    }
  };

  const items = useMemo(() => flattenSchema(schema, expandedDepts, expandedRoles), [schema, expandedDepts, expandedRoles]);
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

  function AddButton({ fixed = false }: { fixed?: boolean }) {
    return (
      <div style={{ ...fixed && { position: 'absolute', top: totalHeight }, width: '100%', padding: '20px', display: 'flex', justifyContent: 'center' }}>
        <button
          onClick={() => addDepartment('New Department')}
          style={{ padding: '8px 16px', background: 'var(--bg-elevated)', border: '1px dashed var(--border-gold)', borderRadius: 'var(--r-md)', color: 'var(--gold-20)', cursor: 'pointer', fontSize: 13, width: '100%' }}
        >
          + Add Department
        </button>
      </div>
    )
  }

  return (
    <div ref={containerRef} style={{ flex: 1, height: '100%', overflow: 'hidden' }}>
      <div className="scroll-area" style={{ overflowY: 'auto', overflowX: 'hidden', height: containerHeight }} onScroll={onScroll}>
        {totalHeight > containerHeight && <AddButton />}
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
                      isExpanded={expandedDepts.has(item.dept._id || item.dept.id)}
                      hasOverride={checkOverride(item.dept._id || item.dept.id, 'department')}
                      onSelect={handleSelect}
                      onToggle={toggleDept}
                      onAddRole={(deptId) => addRole(deptId, 'New Role')}
                      onDelete={(deptId) => { if (confirm('Delete this department and all its contents?')) deleteDepartment(deptId); }}
                      onMove={moveItem}
                    />
                  )}
                  {item.type === 'role' && (
                    <RoleRow
                      role={item.role}
                      isSelected={(item.role._id || item.role.id) === selectedItem?.id && selectedItem?.type === 'role'}
                      isExpanded={expandedRoles.has(item.role._id || item.role.id)}
                      hasOverride={checkOverride(item.role._id || item.role.id, 'role')}
                      onSelect={handleSelect}
                      onToggle={toggleRole}
                      onAddEntry={(roleId) => addEntry(roleId, 'New Name')}
                      onDelete={(roleId) => { if (confirm('Delete this role and all its names?')) deleteRole(roleId); }}
                      onMove={moveItem}
                    />
                  )}
                  {item.type === 'text-block' && (
                    <TextBlockRow
                      block={item.block}
                      isSelected={(item.block._id || item.block.id) === selectedItem?.id && selectedItem?.type === 'text-block'}
                      onSelect={(id) => handleSelect(id, 'text-block')}
                      onDelete={(id) => deleteScrollTextBlock(id)}
                    />
                  )}
                  {item.type === 'entry' && (
                    <EntryRow
                      entry={item.entry}
                      isSelected={(item.entry._id || item.entry.id) === selectedItem?.id && selectedItem?.type === 'entry'}
                      hasOverride={checkOverride(item.entry._id || item.entry.id, 'entry')}
                      onSelect={(id) => handleSelect(id, 'entry')}
                      onDelete={(entryId) => deleteEntry(entryId)}
                      onMove={moveItem}
                    />
                  )}
                </div>
              );
            })}
          </div>

          <AddButton fixed />
        </div>
      </div>
    </div>
  );
}
