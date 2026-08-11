'use client';

import { useState, useEffect, useCallback } from 'react';

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000';

export interface MediaItem {
  _id: string;
  url: string;
  filename: string;
  type: 'image' | 'animation';
  source: 'user_upload' | 'preinstalled';
  category?: string;
  tags?: string[];
  mimeType?: string;
  fileSize?: number;
  createdAt?: string;
}

export function useMediaLibrary(source: 'user_upload' | 'preinstalled') {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`${BASE_URL}/media?source=${source}`, {
        credentials: 'include',
      });
      const json = await res.json();
      setItems(json.items ?? []);
    } catch (e) {
      setError('Failed to load media');
    } finally {
      setIsLoading(false);
    }
  }, [source]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { items, isLoading, error, refresh };
}

export async function uploadMediaFile(file: File, category?: string): Promise<MediaItem> {
  const formData = new FormData();
  formData.append('file', file);
  if (category) formData.append('category', category);

  const res = await fetch(`${BASE_URL}/media/upload`, {
    method: 'POST',
    credentials: 'include',
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Upload failed');
  }

  const json = await res.json();
  return json.media as MediaItem;
}

export async function deleteMediaItem(id: string): Promise<void> {
  const res = await fetch(`${BASE_URL}/media/${id}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error ?? 'Delete failed');
  }
}
