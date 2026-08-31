'use client';

import React, { useMemo, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogBody,
} from '@/components/ui/dialog';
import { useMediaLibrary, type MediaItem } from './useMediaLibrary';

type Source = 'preinstalled' | 'user_upload';

interface AssetPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (url: string) => void;
  /** When set, dialog opens with this category chip pre-selected. User can click "All" to clear. */
  preferCategory?: string;
}

export function AssetPickerDialog({
  open,
  onOpenChange,
  onSelect,
  preferCategory,
}: AssetPickerDialogProps) {
  const [source, setSource] = useState<Source>('preinstalled');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(preferCategory ?? null);

  // Reset filter to the preferred category whenever the dialog re-opens.
  React.useEffect(() => {
    if (open) {
      setCategoryFilter(preferCategory ?? null);
      setSource('preinstalled');
      setSearch('');
    }
  }, [open, preferCategory]);

  const elements = useMediaLibrary('preinstalled');
  const uploads = useMediaLibrary('user_upload');
  const active = source === 'preinstalled' ? elements : uploads;

  const categories = useMemo(() => {
    const cats = new Set<string>();
    active.items.forEach((it) => { if (it.category) cats.add(it.category); });
    return Array.from(cats).sort();
  }, [active.items]);

  const filtered = useMemo(() => {
    return active.items.filter((it) => {
      if (categoryFilter && it.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          it.filename.toLowerCase().includes(q) ||
          it.tags?.some((t) => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [active.items, categoryFilter, search]);

  function pick(item: MediaItem) {
    onSelect(item.url);
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0!">
        <DialogHeader className="px-6! pt-6! pb-4!">
          <DialogTitle>Choose asset</DialogTitle>
        </DialogHeader>

        {/* Source tabs */}
        <div style={{ display: 'flex', gap: 4, padding: '12px 24px 0' }}>
          {(['preinstalled', 'user_upload'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setSource(s)}
              style={{
                padding: '6px 12px', fontSize: 12, borderRadius: 'var(--r-sm)',
                border: `1px solid ${source === s ? 'var(--border-gold)' : 'var(--border-subtle)'}`,
                background: source === s ? 'var(--gold-glow)' : 'transparent',
                color: source === s ? 'var(--gold-20)' : 'var(--text-muted)',
                cursor: 'pointer', fontWeight: source === s ? 600 : 400,
              }}
            >
              {s === 'preinstalled' ? 'Elements' : 'Uploads'}
            </button>
          ))}
        </div>

        <DialogBody
          className="px-6! py-4!"
          style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: '60vh', overflow: 'hidden', padding: '16px 24px' }}
        >
          {/* Search */}
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${source === 'preinstalled' ? 'elements' : 'uploads'}…`}
            style={{
              width: '100%', padding: '6px 10px', borderRadius: 'var(--r-sm)',
              border: '1px solid var(--border-subtle)', background: 'var(--bg-canvas)',
              color: 'var(--text-primary)', fontSize: 12,
            }}
          />

          {/* Category chips */}
          {categories.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              <button
                onClick={() => setCategoryFilter(null)}
                style={{
                  padding: '3px 8px', borderRadius: 'var(--r-full)', fontSize: 10,
                  border: `1px solid ${!categoryFilter ? 'var(--border-gold)' : 'var(--border-subtle)'}`,
                  background: !categoryFilter ? 'var(--gold-glow)' : 'transparent',
                  color: !categoryFilter ? 'var(--gold-20)' : 'var(--text-muted)',
                  cursor: 'pointer', fontWeight: !categoryFilter ? 600 : 400,
                }}
              >
                All
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(categoryFilter === cat ? null : cat)}
                  style={{
                    padding: '3px 8px', borderRadius: 'var(--r-full)', fontSize: 10,
                    border: `1px solid ${categoryFilter === cat ? 'var(--border-gold)' : 'var(--border-subtle)'}`,
                    background: categoryFilter === cat ? 'var(--gold-glow)' : 'transparent',
                    color: categoryFilter === cat ? 'var(--gold-20)' : 'var(--text-muted)',
                    cursor: 'pointer', fontWeight: categoryFilter === cat ? 600 : 400,
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {/* Grid */}
          <div style={{ flex: 1, overflowY: 'auto', paddingRight: 4 }}>
            {active.isLoading && (
              <p style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', paddingTop: 24 }}>Loading…</p>
            )}
            {!active.isLoading && active.error && (
              <p style={{ fontSize: 11, color: 'var(--error)', textAlign: 'center', paddingTop: 24 }}>{active.error}</p>
            )}
            {!active.isLoading && !active.error && filtered.length === 0 && (
              <div style={{ textAlign: 'center', paddingTop: 40 }}>
                <p style={{ fontSize: 28, marginBottom: 8 }}>✦</p>
                <p style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  {active.items.length === 0
                    ? source === 'preinstalled'
                      ? 'No elements available yet.'
                      : 'No uploads yet. Upload from the Uploads side tab.'
                    : 'No matches — try clearing the category filter or search.'}
                </p>
              </div>
            )}
            {filtered.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {filtered.map((item) => (
                  <PickableCard key={item._id} item={item} onPick={pick} />
                ))}
              </div>
            )}
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

function PickableCard({ item, onPick }: { item: MediaItem; onPick: (item: MediaItem) => void }) {
  const isGif = item.mimeType === 'image/gif' || item.type === 'animation';
  return (
    <button
      onClick={() => onPick(item)}
      style={{
        position: 'relative',
        borderRadius: 'var(--r-sm)',
        border: '1px solid var(--border-subtle)',
        background: 'var(--bg-elevated)',
        overflow: 'hidden',
        cursor: 'pointer',
        aspectRatio: '1',
        display: 'flex',
        flexDirection: 'column',
        padding: 0,
      }}
    >
      <div style={{ flex: 1, overflow: 'hidden', background: 'rgba(255,255,255,0.03)', position: 'relative' }}>
        <img
          src={item.url}
          alt={item.filename}
          draggable={false}
          style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
          onError={(e) => { (e.target as HTMLImageElement).style.opacity = '0.2'; }}
        />
        {isGif && (
          <span style={{
            position: 'absolute', bottom: 4, right: 4,
            fontSize: 9, padding: '1px 4px', borderRadius: 2,
            background: 'rgba(0,0,0,0.6)', color: 'var(--gold-20)',
            fontWeight: 700, letterSpacing: '0.05em',
          }}>GIF</span>
        )}
      </div>
      <div style={{
        padding: '4px 6px', fontSize: 9, color: 'var(--text-muted)',
        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        borderTop: '1px solid var(--border-subtle)', textAlign: 'left',
      }}>
        {item.filename}
      </div>
    </button>
  );
}
