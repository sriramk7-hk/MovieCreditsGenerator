'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Sparkles, AlertTriangle } from 'lucide-react';
import { useCreditsStore } from '@/store/creditsStore';
import { useProjectStore } from '@/store/projectStore';
import { LivePreview } from '@/components/editor/LivePreview';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  DUMMY_VIDEO_ID,
  DUMMY_LAYOUT,
  buildDummySchema,
  buildDummyProject,
  remapProjectForPreview,
  templateFromBuiltIn,
  type BuiltInProject,
} from '@/lib/templatePreview';

export interface TemplatePreviewModalProps {
  builtInProject: BuiltInProject | null;
  open: boolean;
  hasContent: boolean;      // true when the current video already has sequences/overlays
  applying: boolean;
  applyError?: string | null;
  // When true, the effect cleanup skips restoring projectStore's project + activeVideoId
  // on close. Used by the parent's apply-success path so it can push server-fresh state
  // into the store and close the modal without that state getting overwritten by the
  // restore. The credit schema is still restored either way (it's regenerated on next open).
  suppressRestoreOnClose?: boolean;
  onClose(): void;
  onApply(): void | Promise<void>;
}

/**
 * Editor-side preview modal for browsing a built-in template before smart-apply.
 * Snapshots the editor's real creditsStore/projectStore state on open, injects
 * a dummy schema + remapped built-in project so LivePreview shows the template's
 * actual composition, and restores the snapshot on close. Nothing here mutates
 * the user's real project — that only happens if they confirm apply, which
 * invokes the same smart-apply flow that TemplateFinder used before.
 */
export function TemplatePreviewModal({
  builtInProject,
  open,
  hasContent,
  applying,
  applyError,
  suppressRestoreOnClose,
  onClose,
  onApply,
}: TemplatePreviewModalProps) {
  const [elapsed, setElapsed] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const setSchema = useCreditsStore((s) => s.setSchema);
  const setProject = useProjectStore((s) => s.setProject);
  const setActiveVideoId = useProjectStore((s) => s.setActiveVideoId);

  // The cleanup runs after render + commit, but reads closure values captured at
  // effect-creation time — so it can't see the latest `suppressRestoreOnClose` prop
  // via closure. Mirror it into a ref updated synchronously in render so the cleanup
  // reads the value that was current when React decided to run the cleanup.
  const suppressRef = useRef(!!suppressRestoreOnClose);
  suppressRef.current = !!suppressRestoreOnClose;

  // Snapshot on open; restore on close. Restore also runs when the component
  // unmounts (e.g. user navigates away with the modal open), so the editor's
  // real state is always recovered — the modal cannot silently corrupt state.
  useEffect(() => {
    if (!open) return;

    const snapSchema = useCreditsStore.getState().schema;
    const snapProject = useProjectStore.getState().project;
    const snapVideoId = useProjectStore.getState().activeVideoId;

    return () => {
      if (snapSchema) setSchema(snapSchema);
      if (!suppressRef.current) {
        useProjectStore.setState({ project: snapProject, activeVideoId: snapVideoId });
      }
    };
  }, [open, setSchema]);

  // Inject the built-in Project's composition into the preview stores whenever
  // the selected template changes while the modal is open.
  useEffect(() => {
    if (!open) return;

    if (!builtInProject) {
      setSchema(buildDummySchema());
      setProject(buildDummyProject());
      setActiveVideoId(DUMMY_VIDEO_ID);
      setElapsed(0);
      setIsPlaying(false);
      return;
    }

    const dummy = buildDummySchema();
    setSchema(dummy);
    const projectClone = remapProjectForPreview(builtInProject, dummy);
    setProject(projectClone);
    const previewVideoId = projectClone?.videos?.[0]?._id || projectClone?.videos?.[0]?.id;
    if (previewVideoId) setActiveVideoId(String(previewVideoId));
    setElapsed(0);
    setIsPlaying(false);
  }, [open, builtInProject, setSchema, setProject, setActiveVideoId]);

  const template = builtInProject ? templateFromBuiltIn(builtInProject) : null;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !applying) onClose(); }}>
      <DialogContent className="!max-w-[960px] !p-0 overflow-hidden">
        <DialogHeader className="!px-6 !py-4 border-b border-[var(--border-subtle)] !space-y-0">
          <div className="flex flex-col !gap-1">
            <DialogTitle>
              {template ? template.name : 'Template preview'}
              {template?.genre && (
                <span
                  className="!ml-3 text-[10px] uppercase tracking-widest font-normal"
                  style={{ color: 'var(--gold-30)' }}
                >
                  {template.genre}
                </span>
              )}
            </DialogTitle>
            <DialogDescription>
              {template?.description ?? 'Preview this template against sample credits before applying.'}
            </DialogDescription>
          </div>
        </DialogHeader>
        <DialogBody className="!px-6 !py-5 !space-y-4">
          {template ? (
            <LivePreview
              customTemplate={template}
              customLayout={DUMMY_LAYOUT}
              elapsed={elapsed}
              isPlaying={isPlaying}
              setElapsed={setElapsed}
              setIsPlaying={setIsPlaying}
              showScrubber
            />
          ) : (
            <div className="flex items-center justify-center py-16 text-xs text-cinema-text-muted">
              Loading preview…
            </div>
          )}

          {hasContent && (
            <div
              className="flex items-start gap-2 !px-3 !py-2 rounded-md text-[11px]"
              style={{
                background: 'rgba(245, 158, 11, 0.08)',
                border: '1px solid rgba(245, 158, 11, 0.4)',
                color: 'rgb(253, 224, 71)',
              }}
            >
              <AlertTriangle className="w-3.5 h-3.5 mt-[1px] flex-shrink-0" />
              <span>
                Applying this template will replace the existing sequences and overlays on this video.
              </span>
            </div>
          )}

          {applyError && (
            <div
              className="!px-3 !py-2 rounded-md text-[11px]"
              style={{
                background: 'rgba(239, 68, 68, 0.08)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                color: 'rgb(252, 165, 165)',
              }}
            >
              {applyError}
            </div>
          )}

          <div className="flex items-center justify-between !pt-1">
            <div className="flex items-center gap-2 text-[11px] text-cinema-text-muted">
              <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--gold-30)' }} />
              <span>Smart apply uses AI to remap the template onto your credits. Can take up to a minute.</span>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={onClose} disabled={applying}>
                Cancel
              </Button>
              <Button
                variant="gold"
                size="sm"
                onClick={onApply}
                disabled={applying || !template}
              >
                {applying ? (
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    Applying…
                  </span>
                ) : (
                  'Apply this template'
                )}
              </Button>
            </div>
          </div>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
