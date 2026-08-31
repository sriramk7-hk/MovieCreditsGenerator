'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useIsDeveloper } from '../../hooks/useIsDeveloper';
import { api } from '../../lib/api';

interface Props {
  projectId: string;
  videoId: string;
  disabled?: boolean;
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error';

export function SaveAsTemplateButton({ projectId, videoId, disabled }: Props) {
  const isDeveloper = useIsDeveloper();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState('');
  const [applyPrompt, setApplyPrompt] = useState('');
  const [status, setStatus] = useState<SaveState>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastTemplateId, setLastTemplateId] = useState<string | null>(null);

  if (!isDeveloper) return null;

  const reset = () => {
    setName('');
    setDescription('');
    setGenre('');
    setApplyPrompt('');
    setStatus('idle');
    setErrorMsg(null);
    setLastTemplateId(null);
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      setErrorMsg('Name is required');
      return;
    }
    setStatus('saving');
    setErrorMsg(null);
    try {
      const result = await api.projects.saveAsBuiltIn({
        sourceProjectId: projectId,
        sourceVideoId: videoId,
        name: name.trim(),
        description: description.trim() || undefined,
        genre: genre.trim() || undefined,
        applyPrompt: applyPrompt.trim() || undefined,
      });
      setLastTemplateId(result.templateId);
      setStatus('saved');
      setTimeout(() => {
        setOpen(false);
        reset();
      }, 1400);
    } catch (e: any) {
      setStatus('error');
      setErrorMsg(e?.message ?? 'Save failed');
    }
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        disabled={disabled}
        title="Publish this video composition as a new built-in template"
      >
        ✨ Save as Template
      </Button>

      <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
        <DialogContent className="max-w-[520px] !p-0 overflow-hidden">
          <DialogHeader className="!px-6 !py-4 border-b border-[var(--border-subtle)] !space-y-0">
            <div className="flex flex-col !gap-1">
              <DialogTitle>Publish as Built-In Template</DialogTitle>
              <DialogDescription>Creates a brand-new template every time — unique ID, no overwrites.</DialogDescription>
            </div>
          </DialogHeader>
          <DialogBody className="!px-6 !py-5 !space-y-4">
            <div
              className="text-[11px] leading-relaxed !p-3 rounded-md border"
              style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
            >
              Snapshots this video&apos;s sequences, free elements, layer order, and merged
              styling as a public built-in template. A fresh Template + Project record is
              created each time — earlier saves are never modified or replaced.
            </div>

            <div className="!space-y-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Name *</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Cinematic Bottom-Left"
                disabled={status === 'saving'}
                className="!px-3"
              />
            </div>

            <div className="!space-y-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Description</label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What makes this template distinctive"
                disabled={status === 'saving'}
                className="!px-3"
              />
            </div>

            <div className="!space-y-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>Genre</label>
              <Input
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                placeholder="e.g. cinematic, horror, arthouse"
                disabled={status === 'saving'}
                className="!px-3"
              />
            </div>

            <div className="!space-y-1.5">
              <label className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                Apply Prompt (Author Intent) — optional
              </label>
              <textarea
                value={applyPrompt}
                onChange={(e) => setApplyPrompt(e.target.value)}
                placeholder="Describe what this template is trying to accomplish (e.g. 'Hero-card intro for top 3 credits, then a dense two-column scroll. Keep the cinematic backdrop slow.')"
                disabled={status === 'saving'}
                rows={4}
                className="w-full !px-3 !py-2 text-xs rounded-md border resize-y"
                style={{
                  borderColor: 'var(--border-subtle)',
                  background: 'var(--bg-input, var(--bg-elevated))',
                  color: 'var(--text-primary)',
                  fontFamily: 'inherit',
                  lineHeight: 1.5,
                }}
              />
              <p className="text-[10px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Sent to the AI agent every time this template is applied. Leave blank to auto-generate
                one from the composition structure.
              </p>
            </div>

            {errorMsg && (
              <div className="text-xs" style={{ color: 'var(--danger, #f87171)' }}>{errorMsg}</div>
            )}

            {status === 'saved' && lastTemplateId && (
              <div className="text-[11px] font-mono !px-2 !py-1.5 rounded border"
                   style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
                Published — new template id: {lastTemplateId}
              </div>
            )}

            <div className="flex justify-end !gap-2 !pt-2">
              <Button variant="ghost" size="sm" onClick={() => { setOpen(false); reset(); }} disabled={status === 'saving'}>
                Cancel
              </Button>
              <Button
                variant="gold"
                size="sm"
                onClick={handleSubmit}
                disabled={status === 'saving' || !name.trim()}
              >
                {status === 'saving' ? 'Saving...' : status === 'saved' ? '✓ Published' : 'Publish'}
              </Button>
            </div>
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  );
}
