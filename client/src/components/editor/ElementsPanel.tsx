'use client';

import { useMemo, useState } from 'react';
import { MediaCard } from './media/MediaCard';
import { useMediaLibrary } from './media/useMediaLibrary';

export function ElementsPanel() {
  const { items, isLoading, error } = useMediaLibrary('preinstalled');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const categories = useMemo(() => {
    const cats = new Set<string>();
    items.forEach(item => { if (item.category) cats.add(item.category); });
    return Array.from(cats).sort();
  }, [items]);

  const filtered = useMemo(() => {
    return items.filter(item => {
      if (selectedCategory && item.category !== selectedCategory) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.filename.toLowerCase().includes(q) ||
          item.tags?.some(t => t.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [items, selectedCategory, search]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Search */}
      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search elements…"
          style={{
            width: '100%', padding: '6px 10px',
            borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)',
            background: 'var(--bg-elevated)', color: 'var(--text-primary)', fontSize: 12,
          }}
        />

        {/* Category chips */}
        {categories.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            <button
              onClick={() => setSelectedCategory(null)}
              style={{
                padding: '3px 8px', borderRadius: 'var(--r-full)', fontSize: 10,
                border: `1px solid ${!selectedCategory ? 'var(--border-gold)' : 'var(--border-subtle)'}`,
                background: !selectedCategory ? 'var(--gold-glow)' : 'transparent',
                color: !selectedCategory ? 'var(--gold-20)' : 'var(--text-muted)',
                cursor: 'pointer', fontWeight: !selectedCategory ? 600 : 400,
              }}
            >
              All
            </button>
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(selectedCategory === cat ? null : cat)}
                style={{
                  padding: '3px 8px', borderRadius: 'var(--r-full)', fontSize: 10,
                  border: `1px solid ${selectedCategory === cat ? 'var(--border-gold)' : 'var(--border-subtle)'}`,
                  background: selectedCategory === cat ? 'var(--gold-glow)' : 'transparent',
                  color: selectedCategory === cat ? 'var(--gold-20)' : 'var(--text-muted)',
                  cursor: 'pointer', fontWeight: selectedCategory === cat ? 600 : 400,
                }}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Grid */}
      <div style={{ flex: 1, overflowY: 'auto', padding: 12 }}>
        {isLoading && (
          <p style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', paddingTop: 24 }}>Loading…</p>
        )}
        {!isLoading && error && (
          <p style={{ fontSize: 11, color: 'var(--error)', textAlign: 'center', paddingTop: 24 }}>{error}</p>
        )}
        {!isLoading && !error && filtered.length === 0 && (
          <div style={{ textAlign: 'center', paddingTop: 40 }}>
            <p style={{ fontSize: 28, marginBottom: 8 }}>✦</p>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5 }}>
              {items.length === 0
                ? 'No elements available yet.'
                : 'No elements match your search.'}
            </p>
          </div>
        )}
        {filtered.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {filtered.map(item => (
              <MediaCard key={item._id} item={item} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
