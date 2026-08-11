'use client';

import { useRef, useState } from 'react';
import { MediaCard } from './media/MediaCard';
import { useMediaLibrary, uploadMediaFile, deleteMediaItem } from './media/useMediaLibrary';
import { Button } from '@/components/ui/button';

const CATEGORY_OPTIONS: { value: string; label: string }[] = [
  { value: '',            label: 'Auto (default)' },
  { value: 'backdrop',    label: 'Backdrop' },
  { value: 'border',      label: 'Border' },
  { value: 'ornament',    label: 'Ornament' },
  { value: 'image',       label: 'Image' },
  { value: 'logo',        label: 'Logo' },
  { value: 'divider',     label: 'Divider' },
  { value: 'lower-third', label: 'Lower third' },
  { value: 'overlay',     label: 'Overlay' },
];

export function UploadsPanel() {
  const { items, isLoading, error, refresh } = useMediaLibrary('user_upload');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [category, setCategory] = useState<string>('');

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    setIsUploading(true);
    setUploadError(null);
    try {
      await uploadMediaFile(file, category || undefined);
      await refresh();
    } catch (err: any) {
      setUploadError(err.message ?? 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteMediaItem(id);
      await refresh();
    } catch {
      // silent
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Upload button */}
      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp,image/svg+xml"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          disabled={isUploading}
          style={{
            width: '100%', padding: '5px 8px', borderRadius: 'var(--r-sm)',
            border: '1px solid var(--border-subtle)', background: 'var(--bg-elevated)',
            color: 'var(--text-primary)', fontSize: 11,
          }}
        >
          {CATEGORY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>{opt.label}</option>
          ))}
        </select>
        <Button
          variant="gold"
          size="sm"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
          style={{ width: '100%' }}
        >
          {isUploading ? 'Uploading…' : '↑ Upload Image'}
        </Button>
        {uploadError && (
          <p style={{ fontSize: 10, color: 'var(--error)', marginTop: 6 }}>{uploadError}</p>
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
        {!isLoading && !error && items.length === 0 && (
          <div style={{ textAlign: 'center', paddingTop: 40 }}>
            <p style={{ fontSize: 28, marginBottom: 8 }}>🖼️</p>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', lineHeight: 1.5 }}>
              No uploads yet.<br />Click Upload Image to get started.
            </p>
          </div>
        )}
        {items.length > 0 && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {items.map(item => (
              <MediaCard key={item._id} item={item} onDelete={handleDelete} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
