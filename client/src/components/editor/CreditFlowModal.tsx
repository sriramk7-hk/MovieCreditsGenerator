'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useProjectStore } from '../../store/projectStore';
import { useCreditsStore } from '../../store/creditsStore';
import type { VideoSequence, ManifestItem, SequenceType, CardTextElement } from '@shared/types/project.types';
import { generateObjectId } from '@shared/utils/positionUtils';
import { calculateCenteredYPositions } from '@shared/utils/calculateLayout';
import { isTextBlock, type Role, type CreditEntry } from '@shared/types/credit.types';

const TYPE_META: Record<SequenceType, { label: string; color: string; bg: string; border: string }> = {
  'card':         { label: 'CARD',    color: 'var(--gold-20)',              bg: 'rgba(255,215,0,0.10)',  border: 'rgba(255,215,0,0.30)'   },
  'opening-card': { label: 'OPENING', color: 'var(--gold-20)',              bg: 'rgba(255,215,0,0.07)',  border: 'rgba(255,215,0,0.20)'   },
  'name-card':    { label: 'NAME',    color: 'rgba(192,132,252,0.90)',      bg: 'rgba(168,85,247,0.08)', border: 'rgba(168,85,247,0.30)'  },
  'scroll':       { label: 'SCROLL',  color: 'var(--text-secondary)',       bg: 'rgba(255,255,255,0.04)',border: 'rgba(255,255,255,0.12)' },
  'end-card':     { label: 'END',     color: 'rgba(94,234,212,0.85)',       bg: 'rgba(20,184,166,0.08)', border: 'rgba(20,184,166,0.25)'  },
  'split-screen': { label: 'SPLIT',   color: 'rgba(125,211,252,0.90)',      bg: 'rgba(56,189,248,0.08)', border: 'rgba(56,189,248,0.25)'  },
};

const DEFAULT_DURATIONS: Record<SequenceType, number> = {
  'card': 5, 'opening-card': 5, 'name-card': 4, 'scroll': 60, 'end-card': 5, 'split-screen': 60,
};

const SCROLL_TYPES = new Set<SequenceType>(['scroll', 'split-screen']);

const CORMORANT = 'var(--font-cormorant-garamond)';

type AddChoice = 'opening-card' | 'closing-card' | 'scroll';

function getSeqName(seq: VideoSequence): string {
  if (seq.label) return seq.label;
  const l = TYPE_META[seq.type].label;
  return l.charAt(0) + l.slice(1).toLowerCase() + ' Sequence';
}

// ── Shared style helpers ──────────────────────────────────────────────────────

const sectionLabel = (small?: boolean): React.CSSProperties => ({
  fontFamily: CORMORANT,
  fontStyle: 'italic',
  fontSize: small ? 12 : 14,
  fontWeight: 500,
  color: 'var(--gold-30)',
  textTransform: 'uppercase',
  letterSpacing: '0.12em',
});

const manifestRow: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 10,
  padding: '8px 12px',
  borderRadius: 'var(--r-sm)',
  background: 'var(--bg-elevated)',
  border: '1px solid var(--border-subtle)',
  cursor: 'grab',
  userSelect: 'none',
  transition: 'border-color 0.1s, box-shadow 0.1s',
};

const addBtn = (hover?: boolean): React.CSSProperties => ({
  width: '100%',
  padding: '8px 12px',
  fontSize: 12,
  fontWeight: 500,
  textAlign: 'left',
  background: 'var(--bg-elevated)',
  border: `1px solid ${hover ? 'var(--border-gold)' : 'var(--border-subtle)'}`,
  borderRadius: 'var(--r-sm)',
  color: 'var(--text-primary)',
  cursor: 'pointer',
  transition: 'border-color 0.12s',
});

const inp: React.CSSProperties = {
  padding: '5px 8px', fontSize: 12, background: 'var(--bg-canvas)',
  border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)',
  color: 'var(--text-primary)', outline: 'none', flex: 1,
};

// ── AddSequenceForm ───────────────────────────────────────────────────────────

function AddSequenceForm({ onClose }: { onClose: () => void }) {
  const [choice, setChoice] = useState<AddChoice>('opening-card');
  const [duration, setDuration] = useState(5);
  const { addSequence } = useProjectStore();

  function handleChoice(c: AddChoice) {
    setChoice(c);
    setDuration(c === 'scroll' ? DEFAULT_DURATIONS.scroll : DEFAULT_DURATIONS.card);
  }

  function handleAdd() {
    addSequence({
      id: generateObjectId(),
      type: choice === 'scroll' ? 'scroll' : 'card',
      durationInSeconds: duration,
      label: choice === 'opening-card' ? 'Opening Card' : choice === 'closing-card' ? 'Closing Card' : undefined,
      sequenceOverrides: { backgroundColor: 'transparent' },
      ...(choice === 'scroll' ? { renderManifest: [] } : {}),
    }, choice === 'opening-card' ? 'front' : 'back');
    onClose();
  }

  const formInp: React.CSSProperties = {
    padding: '6px 10px', fontSize: 12, background: 'var(--bg-canvas)',
    border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)',
    color: 'var(--text-primary)', outline: 'none', width: '100%',
  };

  return (
    <div style={{ margin: '8px 12px', background: 'var(--bg-elevated)', border: '1px solid var(--border-default)', borderRadius: 'var(--r-md)', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
      <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-primary)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>New Sequence</span>
      <select style={formInp} value={choice} onChange={(e) => handleChoice(e.target.value as AddChoice)}>
        <option value="opening-card">Opening Card</option>
        <option value="closing-card">Closing Card</option>
        <option value="scroll">Credits Roll</option>
      </select>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 11, color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>Duration (s)</span>
        <input
          style={{ ...formInp, flex: 1, width: 'auto' }}
          type="number" min={0.5} step={0.5} value={duration}
          onChange={(e) => { const v = parseFloat(e.target.value); if (v >= 0.5) setDuration(v); }}
        />
      </div>
      <div style={{ display: 'flex', gap: 6 }}>
        <button onClick={onClose} style={{ flex: 1, padding: '6px 0', fontSize: 11, cursor: 'pointer', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', background: 'transparent', color: 'var(--text-muted)' }}>Cancel</button>
        <button onClick={handleAdd} style={{ flex: 1, padding: '6px 0', fontSize: 11, cursor: 'pointer', fontWeight: 600, border: '1px solid var(--border-gold)', borderRadius: 'var(--r-sm)', background: 'var(--gold-glow)', color: 'var(--gold-20)' }}>Add</button>
      </div>
    </div>
  );
}

// ── ExpandedRoleEntries (entries editor for a manifest role item) ─────────────

function ExpandedRoleEntries({ roleId, allRoles }: { roleId: string; allRoles: { id: string; title: string; entries: CreditEntry[] }[] }) {
  const { addEntry, deleteEntry, updateEntryName, updateEntryCharacterName, updateRoleTitle } = useCreditsStore();
  const role = allRoles.find(r => r.id === roleId);
  if (!role) return null;

  return (
    <div style={{ marginTop: 6, paddingLeft: 22, display: 'flex', flexDirection: 'column', gap: 6 }}>
      {/* Role title editor */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
        <span style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', flexShrink: 0 }}>Role</span>
        <input
          value={role.title}
          onChange={(e) => updateRoleTitle(roleId, e.target.value)}
          placeholder="Role title"
          style={{ ...inp, fontSize: 11, fontStyle: 'italic', color: 'var(--gold-30)' }}
        />
      </div>

      {/* Entry list */}
      {role.entries.filter(e => (e as any).type !== 'image').map((entry) => {
        const entryId = entry._id || entry.id || '';
        return (
          <div key={entryId} style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 3, flex: 1, minWidth: 0 }}>
              <input
                value={entry.name}
                onChange={(e) => updateEntryName(entryId, e.target.value)}
                placeholder="Name"
                style={{ ...inp, fontSize: 12 }}
              />
              <input
                value={entry.characterName ?? ''}
                onChange={(e) => updateEntryCharacterName(entryId, e.target.value)}
                placeholder="Character (optional)"
                style={{ ...inp, fontSize: 11, color: 'var(--text-secondary)' }}
              />
            </div>
            <button
              onClick={() => deleteEntry(entryId)}
              style={{ flexShrink: 0, width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 11, borderRadius: 'var(--r-xs)', alignSelf: 'flex-start', marginTop: 1 }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--error)'; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-muted)'; }}
              title="Delete entry"
            >✕</button>
          </div>
        );
      })}

      {/* Add entry */}
      <button
        onClick={() => addEntry(roleId, 'New Name')}
        style={{ alignSelf: 'flex-start', padding: '4px 10px', fontSize: 11, background: 'transparent', border: '1px dashed var(--border-subtle)', borderRadius: 'var(--r-xs)', color: 'var(--text-muted)', cursor: 'pointer', transition: 'color 0.1s, border-color 0.1s' }}
        onMouseEnter={(e) => { const b = e.currentTarget; b.style.color = 'var(--gold-30)'; b.style.borderColor = 'var(--border-gold)'; }}
        onMouseLeave={(e) => { const b = e.currentTarget; b.style.color = 'var(--text-muted)'; b.style.borderColor = 'var(--border-subtle)'; }}
      >+ Add Entry</button>
    </div>
  );
}

// ── CardRightPanel ────────────────────────────────────────────────────────────

function CardRightPanel({ seq }: { seq: VideoSequence }) {
  const { addCardTextElement, setSelectedCardElementId } = useProjectStore();
  const schema = useCreditsStore((s) => s.schema);
  const [showRolePicker, setShowRolePicker] = useState(false);
  const [roleId, setRoleId] = useState('');

  const allRoles = schema?.departments.flatMap(d =>
    d.roles.filter(r => !isTextBlock(r)).map(r => ({ id: (r as Role)._id || r.id || '', title: (r as Role).title }))
  ) ?? [];

  function handleAddText() {
    const id = generateObjectId();
    addCardTextElement(seq.id, { id, text: 'New Text', x: 960, y: 540, fontSize: 80, textAlign: 'center' });
    setSelectedCardElementId(id);
  }

  function handleAddRole() {
    if (!roleId) return;
    const [titleY, entriesY] = calculateCenteredYPositions([{ fontSize: 48 }, { fontSize: 80 }], 32);
    const titleId = generateObjectId();
    const entriesId = generateObjectId();
    addCardTextElement(seq.id, { id: titleId, text: '', roleId, isRoleTitle: true, x: 960, y: titleY, fontSize: 48, textAlign: 'center' });
    addCardTextElement(seq.id, { id: entriesId, text: '', roleId, isRoleTitle: false, x: 960, y: entriesY, fontSize: 80, textAlign: 'center' });
    setSelectedCardElementId(entriesId);
    setRoleId('');
    setShowRolePicker(false);
  }

  const count = seq.sequenceOverrides?.textElements?.length ?? 0;

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Info */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 5 }}>Type</div>
          <span style={{
            display: 'inline-block', fontSize: 10, fontWeight: 700, letterSpacing: '0.1em',
            padding: '3px 8px', borderRadius: 'var(--r-xs)',
            background: TYPE_META[seq.type].bg, color: TYPE_META[seq.type].color,
            border: `1px solid ${TYPE_META[seq.type].border}`,
          }}>{TYPE_META[seq.type].label}</span>
        </div>
        <div>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 5 }}>Duration</div>
          <span style={{ fontSize: 13, color: 'var(--text-primary)' }}>{seq.durationInSeconds}s</span>
        </div>
        <div>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 5 }}>Elements</div>
          <span style={{ fontSize: 13, color: 'var(--text-primary)' }}>{count} element{count !== 1 ? 's' : ''}</span>
        </div>
      </div>

      <div style={{ borderTop: '1px solid var(--border-dim)' }} />

      {/* Add controls */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 2 }}>Add Elements</div>

        <button
          onClick={handleAddText}
          style={addBtn()}
          onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-gold)'; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-subtle)'; }}
        >+ Add Text</button>

        {showRolePicker ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: '10px 12px', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', background: 'var(--bg-elevated)' }}>
            <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Select Role</span>
            <select
              style={{ fontSize: 12, padding: '5px 8px', background: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', color: 'var(--text-primary)', outline: 'none' }}
              value={roleId}
              onChange={(e) => setRoleId(e.target.value)}
            >
              <option value="">— Choose role —</option>
              {allRoles.map(r => <option key={r.id} value={r.id}>{r.title || r.id}</option>)}
            </select>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                onClick={handleAddRole}
                disabled={!roleId}
                style={{ flex: 1, padding: '6px 0', fontSize: 11, fontWeight: 600, cursor: roleId ? 'pointer' : 'not-allowed', border: `1px solid ${roleId ? 'var(--border-gold)' : 'var(--border-subtle)'}`, borderRadius: 'var(--r-sm)', background: roleId ? 'var(--gold-glow)' : 'transparent', color: roleId ? 'var(--gold-20)' : 'var(--text-muted)' }}
              >Add</button>
              <button
                onClick={() => { setShowRolePicker(false); setRoleId(''); }}
                style={{ flex: 1, padding: '6px 0', fontSize: 11, cursor: 'pointer', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', background: 'transparent', color: 'var(--text-muted)' }}
              >Cancel</button>
            </div>
          </div>
        ) : (
          <button
            onClick={() => setShowRolePicker(true)}
            style={addBtn()}
            onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-gold)'; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-subtle)'; }}
          >+ Add Role Reference</button>
        )}
      </div>
    </div>
  );
}

// ── CardCenterPanel ───────────────────────────────────────────────────────────

function CardCenterPanel({ seq }: { seq: VideoSequence }) {
  const { removeCardTextElement } = useProjectStore();
  const schema = useCreditsStore((s) => s.schema);

  const allRoles = schema?.departments.flatMap(d =>
    d.roles.filter(r => !isTextBlock(r)).map(r => ({ id: (r as Role)._id || r.id || '', title: (r as Role).title }))
  ) ?? [];

  const textEls: CardTextElement[] = seq.sequenceOverrides?.textElements ?? [];

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div style={{ padding: '14px 20px 10px', borderBottom: '1px solid var(--border-dim)', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={sectionLabel()}>Card Elements</span>
        <span style={{ fontSize: 10, color: 'var(--text-muted)', letterSpacing: '0.04em' }}>{textEls.length} element{textEls.length !== 1 ? 's' : ''}</span>
      </div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {textEls.length === 0 && (
          <p style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic', lineHeight: 1.7, paddingTop: 24, textAlign: 'center' }}>
            No elements yet.<br />Use the right panel to add text or role references.
          </p>
        )}
        {textEls.map((el) => {
          const roleLabel = el.roleId
            ? allRoles.find(r => r.id === el.roleId)?.title ?? el.roleId
            : null;
          return (
            <div key={el.id} style={{ ...manifestRow, cursor: 'default' }}>
              <span style={{ fontSize: 13, color: 'var(--gold-40)', flexShrink: 0, width: 22, textAlign: 'center', fontWeight: 700 }}>
                {el.roleId ? '▸' : 'T'}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {el.roleId
                    ? `${roleLabel} · ${el.isRoleTitle ? 'Title' : 'Entries'}`
                    : (el.text || 'Text Element')}
                </div>
                <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: 2 }}>
                  {el.roleId ? 'Role reference' : 'Custom text'}
                </div>
              </div>
              <button
                onClick={() => removeCardTextElement(seq.id, el.id)}
                style={{ flexShrink: 0, width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', borderRadius: 'var(--r-xs)', fontSize: 12, transition: 'color 0.1s' }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--error)'; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-muted)'; }}
                title="Remove"
              >✕</button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Main modal ────────────────────────────────────────────────────────────────

export function CreditFlowModal({ onClose }: { onClose: () => void }) {
  const [mounted, setMounted] = useState(false);
  const [selectedSeqId, setSelectedSeqId] = useState<string | null>(null);
  const [seqDragSrc, setSeqDragSrc] = useState<number | null>(null);
  const [seqDragOver, setSeqDragOver] = useState<number | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showRolePicker, setShowRolePicker] = useState(false);
  const [selectedRoleId, setSelectedRoleId] = useState('');
  const [mfDragSrc, setMfDragSrc] = useState<number | null>(null);
  const [mfDragOver, setMfDragOver] = useState<number | null>(null);
  const [expandedRoles, setExpandedRoles] = useState<Set<string>>(new Set());

  const { project, activeVideoId, reorderSequences, updateSequenceManifest } = useProjectStore();
  const schema = useCreditsStore((s) => s.schema);

  useEffect(() => { setMounted(true); }, []);

  if (!mounted) return null;

  const activeVideo = project?.videos?.find(v => (v._id || v.id) === activeVideoId);
  const sequences: VideoSequence[] = activeVideo?.sequences ?? [];
  const selectedSeq = sequences.find(s => s.id === selectedSeqId) ?? null;
  const isScrollSeq = selectedSeq ? SCROLL_TYPES.has(selectedSeq.type) : false;
  const manifest: ManifestItem[] = selectedSeq?.renderManifest ?? [];

  const allRoles = schema?.departments.flatMap(d =>
    d.roles.filter(r => !isTextBlock(r)).map(r => ({
      id: (r as Role)._id || r.id || '',
      title: (r as Role).title,
      entries: (r as Role).entries as CreditEntry[],
    }))
  ) ?? [];

  function getRoleTitle(targetId: string): string {
    return allRoles.find(r => r.id === targetId)?.title ?? targetId;
  }

  function toggleRoleExpand(roleId: string) {
    setExpandedRoles(prev => {
      const next = new Set(prev);
      if (next.has(roleId)) next.delete(roleId); else next.add(roleId);
      return next;
    });
  }

  function handleSeqDrop(toIdx: number) {
    if (seqDragSrc === null || seqDragSrc === toIdx) { setSeqDragSrc(null); setSeqDragOver(null); return; }
    const ids = sequences.map(s => s.id);
    const [moved] = ids.splice(seqDragSrc, 1);
    ids.splice(toIdx, 0, moved);
    reorderSequences(ids);
    setSeqDragSrc(null);
    setSeqDragOver(null);
  }

  function handleManifestDrop(toIdx: number) {
    if (mfDragSrc === null || mfDragSrc === toIdx || !selectedSeqId) { setMfDragSrc(null); setMfDragOver(null); return; }
    const items = [...manifest];
    const [moved] = items.splice(mfDragSrc, 1);
    items.splice(toIdx, 0, moved);
    updateSequenceManifest(selectedSeqId, items.map((item, i) => ({ ...item, order: i })));
    setMfDragSrc(null);
    setMfDragOver(null);
  }

  function addRoleToManifest() {
    if (!selectedSeqId || !selectedRoleId) return;
    if (manifest.some(m => m.targetId === selectedRoleId)) return;
    updateSequenceManifest(selectedSeqId, [...manifest, { targetId: selectedRoleId, itemType: 'role', order: manifest.length }]);
    setSelectedRoleId('');
    setShowRolePicker(false);
  }

  function addTextBlock() {
    if (!selectedSeqId) return;
    updateSequenceManifest(selectedSeqId, [...manifest, { targetId: generateObjectId(), itemType: 'text-block', textContent: 'New text block', order: manifest.length }]);
  }

  function removeManifestItem(targetId: string) {
    if (!selectedSeqId) return;
    updateSequenceManifest(selectedSeqId, manifest.filter(m => m.targetId !== targetId).map((m, i) => ({ ...m, order: i })));
  }

  // ── Scroll manifest center panel ──────────────────────────────────────────

  function renderScrollCenter() {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ padding: '14px 20px 10px', borderBottom: '1px solid var(--border-dim)', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={sectionLabel()}>Manifest Items</span>
          <span style={{ fontSize: 10, color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
            {manifest.length} item{manifest.length !== 1 ? 's' : ''} · drag to reorder
          </span>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {manifest.length === 0 && (
            <p style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic', lineHeight: 1.7, paddingTop: 24, textAlign: 'center' }}>
              No manifest items yet.<br />Add roles or text blocks from the right panel.
            </p>
          )}
          {manifest.map((item, idx) => {
            const isDragging = mfDragSrc === idx;
            const isOver = mfDragOver === idx && mfDragSrc !== idx;
            const isRole = item.itemType === 'role';
            const isExpanded = isRole && expandedRoles.has(item.targetId);
            const label = isRole ? getRoleTitle(item.targetId) : (item.textContent ?? 'Text Block');

            return (
              <div key={item.targetId}>
                <div
                  draggable
                  onDragStart={() => setMfDragSrc(idx)}
                  onDragOver={(e) => { e.preventDefault(); setMfDragOver(idx); }}
                  onDrop={() => handleManifestDrop(idx)}
                  onDragEnd={() => { setMfDragSrc(null); setMfDragOver(null); }}
                  style={{
                    ...manifestRow,
                    opacity: isDragging ? 0.4 : 1,
                    borderTopWidth: isOver ? 2 : 1,
                    borderTopColor: isOver ? 'rgba(201,168,76,0.6)' : 'var(--border-subtle)',
                    boxShadow: isDragging ? '0 18px 40px -10px rgba(0,0,0,0.75)' : 'none',
                    borderColor: isDragging ? 'rgba(201,168,76,0.6)' : 'var(--border-subtle)',
                    borderBottomLeftRadius: isExpanded ? 0 : undefined,
                    borderBottomRightRadius: isExpanded ? 0 : undefined,
                    borderBottomColor: isExpanded ? 'transparent' : 'var(--border-subtle)',
                  }}
                >
                  <span style={{ fontSize: 15, color: 'var(--gold-40)', flexShrink: 0, width: 22, textAlign: 'center' }}>
                    {isRole ? '▸' : '¶'}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {label}
                    </div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: 2 }}>
                      {isRole ? 'Role' : 'Text Block'}
                    </div>
                  </div>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)', flexShrink: 0 }}>{idx + 1}</span>
                  {isRole && (
                    <button
                      onClick={() => toggleRoleExpand(item.targetId)}
                      style={{ flexShrink: 0, width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 'none', color: isExpanded ? 'var(--gold-30)' : 'var(--text-muted)', cursor: 'pointer', borderRadius: 'var(--r-xs)', fontSize: 10, transition: 'color 0.1s', transform: isExpanded ? 'rotate(90deg)' : 'none' }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--gold-30)'; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.color = isExpanded ? 'var(--gold-30)' : 'var(--text-muted)'; }}
                      title={isExpanded ? 'Collapse' : 'Expand entries'}
                    >▶</button>
                  )}
                  <button
                    onClick={() => removeManifestItem(item.targetId)}
                    style={{ flexShrink: 0, width: 22, height: 22, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', borderRadius: 'var(--r-xs)', fontSize: 12, transition: 'color 0.1s' }}
                    onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--error)'; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-muted)'; }}
                    title="Remove"
                  >✕</button>
                </div>

                {/* Expanded entries */}
                {isExpanded && (
                  <div style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    borderTop: 'none',
                    borderRadius: `0 0 var(--r-sm) var(--r-sm)`,
                    padding: '4px 12px 12px',
                  }}>
                    <ExpandedRoleEntries roleId={item.targetId} allRoles={allRoles} />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // ── Scroll right panel ────────────────────────────────────────────────────

  function renderScrollRight() {
    return (
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ flex: 1, overflowY: 'auto', padding: '6px 0' }}>
          {manifest.length === 0 && (
            <p style={{ padding: '16px', fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic', lineHeight: 1.6 }}>No items yet.</p>
          )}
          {manifest.map((item, idx) => {
            const isDragging = mfDragSrc === idx;
            const isOver = mfDragOver === idx && mfDragSrc !== idx;
            const label = item.itemType === 'role' ? getRoleTitle(item.targetId) : (item.textContent ?? 'Text Block');
            return (
              <div
                key={item.targetId}
                draggable
                onDragStart={() => setMfDragSrc(idx)}
                onDragOver={(e) => { e.preventDefault(); setMfDragOver(idx); }}
                onDrop={() => handleManifestDrop(idx)}
                onDragEnd={() => { setMfDragSrc(null); setMfDragOver(null); }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 8,
                  padding: '7px 14px',
                  cursor: 'grab', userSelect: 'none',
                  borderTop: isOver ? '2px solid rgba(201,168,76,0.6)' : '2px solid transparent',
                  opacity: isDragging ? 0.4 : 1,
                  background: isDragging ? 'var(--bg-elevated)' : 'transparent',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.background = 'rgba(255,255,255,0.03)'; }}
                onMouseLeave={(e) => { if (!isDragging) (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
              >
                <span style={{ fontSize: 11, color: 'var(--gold-40)', flexShrink: 0, width: 16, textAlign: 'center' }}>
                  {item.itemType === 'role' ? '▸' : '¶'}
                </span>
                <span style={{ flex: 1, fontSize: 12, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {label}
                </span>
                <button
                  onClick={() => removeManifestItem(item.targetId)}
                  style={{ flexShrink: 0, background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 11, padding: '2px 4px', borderRadius: 'var(--r-xs)', transition: 'color 0.1s' }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--error)'; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-muted)'; }}
                >✕</button>
              </div>
            );
          })}
        </div>

        <div style={{ padding: '10px 12px', borderTop: '1px solid var(--border-dim)', display: 'flex', flexDirection: 'column', gap: 7, flexShrink: 0 }}>
          {showRolePicker ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <select
                style={{ fontSize: 12, padding: '5px 8px', background: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', color: 'var(--text-primary)', outline: 'none' }}
                value={selectedRoleId}
                onChange={(e) => setSelectedRoleId(e.target.value)}
              >
                <option value="">— Choose role —</option>
                {allRoles.map(r => <option key={r.id} value={r.id}>{r.title || r.id}</option>)}
              </select>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  onClick={addRoleToManifest}
                  disabled={!selectedRoleId}
                  style={{ flex: 1, padding: '6px 0', fontSize: 11, fontWeight: 600, cursor: selectedRoleId ? 'pointer' : 'not-allowed', border: `1px solid ${selectedRoleId ? 'var(--border-gold)' : 'var(--border-subtle)'}`, borderRadius: 'var(--r-sm)', background: selectedRoleId ? 'var(--gold-glow)' : 'transparent', color: selectedRoleId ? 'var(--gold-20)' : 'var(--text-muted)' }}
                >Add</button>
                <button
                  onClick={() => { setShowRolePicker(false); setSelectedRoleId(''); }}
                  style={{ flex: 1, padding: '6px 0', fontSize: 11, cursor: 'pointer', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', background: 'transparent', color: 'var(--text-muted)' }}
                >Cancel</button>
              </div>
            </div>
          ) : (
            <>
              <button
                onClick={() => setShowRolePicker(true)}
                style={addBtn()}
                onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-gold)'; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-subtle)'; }}
              >+ Add Role Reference</button>
              <button
                onClick={addTextBlock}
                style={addBtn()}
                onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-gold)'; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--border-subtle)'; }}
              >+ Add Text Block</button>
            </>
          )}
        </div>
      </div>
    );
  }

  return createPortal(
    <div
      style={{
        position: 'fixed', inset: 0,
        background: 'rgba(0,0,0,0.85)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        display: 'flex', flexDirection: 'column',
        zIndex: 9999,
      }}
      onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}
      tabIndex={-1}
    >
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div style={{
        height: 52, flexShrink: 0,
        display: 'flex', alignItems: 'center', gap: 10, padding: '0 20px',
        borderBottom: '1px solid var(--border-subtle)',
        background: 'var(--bg-overlay)',
        backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
      }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="15 18 9 12 15 6" />
        </svg>
        <span style={{ fontSize: 13, fontWeight: 500, color: 'var(--text-primary)' }}>{project?.projectName ?? '—'}</span>
        <span style={{ fontSize: 13, color: 'var(--border-strong)' }}>/</span>
        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{activeVideo?.videoName ?? '—'}</span>
        <span style={{ fontSize: 13, color: 'var(--border-strong)' }}>/</span>
        <span style={{ fontFamily: CORMORANT, fontStyle: 'italic', fontSize: 15, color: 'var(--gold-30)', letterSpacing: '0.06em' }}>Sequence Flow</span>
        <div style={{ flex: 1 }} />
        {sequences.length > 0 && (
          <span style={{ fontSize: 11, color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
            {sequences.length} sequence{sequences.length !== 1 ? 's' : ''}
          </span>
        )}
        <button
          onClick={onClose}
          style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 13, transition: 'color 0.12s, border-color 0.12s' }}
          onMouseEnter={(e) => { const b = e.currentTarget; b.style.color = 'var(--text-primary)'; b.style.borderColor = 'var(--border-default)'; }}
          onMouseLeave={(e) => { const b = e.currentTarget; b.style.color = 'var(--text-muted)'; b.style.borderColor = 'var(--border-subtle)'; }}
        >✕</button>
      </div>

      {/* ── Body: 3 columns ────────────────────────────────────────────────── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

        {/* ── LEFT: Sequence list ── */}
        <div style={{ width: 216, flexShrink: 0, display: 'flex', flexDirection: 'column', borderRight: '1px solid var(--border-subtle)', background: 'var(--bg-surface)', overflow: 'hidden' }}>
          <div style={{ padding: '14px 16px 10px', borderBottom: '1px solid var(--border-dim)', flexShrink: 0 }}>
            <span style={sectionLabel()}>Sequence Flow</span>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', padding: '6px 0' }}>
            {sequences.length === 0 && (
              <p style={{ padding: '16px', fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic', lineHeight: 1.6 }}>No sequences yet.</p>
            )}
            {sequences.map((seq, idx) => {
              const meta = TYPE_META[seq.type];
              const isSelected = seq.id === selectedSeqId;
              const isDragging = seqDragSrc === idx;
              const isOver = seqDragOver === idx && seqDragSrc !== idx;
              return (
                <div
                  key={seq.id}
                  draggable
                  onDragStart={() => setSeqDragSrc(idx)}
                  onDragOver={(e) => { e.preventDefault(); setSeqDragOver(idx); }}
                  onDrop={() => handleSeqDrop(idx)}
                  onDragEnd={() => { setSeqDragSrc(null); setSeqDragOver(null); }}
                  onClick={() => setSelectedSeqId(seq.id)}
                  style={{
                    display: 'flex', alignItems: 'flex-start', gap: 10,
                    padding: '9px 14px', cursor: 'pointer',
                    borderLeft: isSelected ? '3px solid var(--gold-30)' : '3px solid transparent',
                    borderTop: isOver ? '2px solid rgba(201,168,76,0.6)' : '2px solid transparent',
                    background: isSelected ? 'var(--bg-elevated)' : 'transparent',
                    opacity: isDragging ? 0.4 : 1,
                    transition: 'background 0.1s', userSelect: 'none',
                  }}
                  onMouseEnter={(e) => { if (!isSelected) (e.currentTarget as HTMLDivElement).style.background = 'rgba(255,255,255,0.03)'; }}
                  onMouseLeave={(e) => { if (!isSelected) (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
                >
                  <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--gold-40)', minWidth: 16, lineHeight: '18px', flexShrink: 0 }}>{idx + 1}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {getSeqName(seq)}
                    </div>
                    <span style={{
                      display: 'inline-block', marginTop: 3,
                      fontSize: 9, fontWeight: 700, letterSpacing: '0.1em',
                      padding: '2px 6px', borderRadius: 'var(--r-xs)',
                      background: meta.bg, color: meta.color, border: `1px solid ${meta.border}`,
                    }}>{meta.label}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ borderTop: '1px solid var(--border-dim)', flexShrink: 0 }}>
            {showAddForm ? (
              <AddSequenceForm onClose={() => setShowAddForm(false)} />
            ) : (
              <button
                onClick={() => setShowAddForm(true)}
                style={{ width: '100%', padding: '11px 16px', fontSize: 12, fontWeight: 500, textAlign: 'left', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', transition: 'color 0.12s' }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--gold-30)'; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.color = 'var(--text-muted)'; }}
              >＋ Add Sequence</button>
            )}
          </div>
        </div>

        {/* ── CENTER ── */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'var(--bg-canvas)' }}>
          {!selectedSeq ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontFamily: CORMORANT, fontStyle: 'italic', fontSize: 24, color: 'var(--gold-40)', marginBottom: 10, letterSpacing: '0.06em' }}>Sequence Flow</div>
                <p style={{ fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.7, maxWidth: 320 }}>
                  Select a sequence from the list to manage its flow and render manifest.
                </p>
              </div>
            </div>
          ) : isScrollSeq ? renderScrollCenter() : <CardCenterPanel seq={selectedSeq} />}
        </div>

        {/* ── RIGHT ── */}
        <div style={{ width: 256, flexShrink: 0, display: 'flex', flexDirection: 'column', borderLeft: '1px solid var(--border-subtle)', background: 'var(--bg-surface)', overflow: 'hidden' }}>
          <div style={{ padding: '14px 16px 10px', borderBottom: '1px solid var(--border-dim)', flexShrink: 0 }}>
            <span style={sectionLabel(true)}>
              {isScrollSeq ? 'Render Manifest' : selectedSeq ? 'Details' : 'Properties'}
            </span>
            {isScrollSeq && (
              <span style={{ display: 'block', fontSize: 10, color: 'var(--text-muted)', marginTop: 2, letterSpacing: '0.04em' }}>drag to reorder</span>
            )}
          </div>

          {!selectedSeq ? (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', fontStyle: 'italic', textAlign: 'center', lineHeight: 1.6 }}>
                Select a sequence to view properties.
              </p>
            </div>
          ) : isScrollSeq ? renderScrollRight() : <CardRightPanel seq={selectedSeq} />}
        </div>

      </div>
    </div>,
    document.body
  );
}
