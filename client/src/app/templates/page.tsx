'use client';

import React, { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { WorkspaceSideNav } from '@/components/workspace/WorkspaceSideNav';
import { TemplatesGallery } from '@/components/workspace/TemplatesGallery';
import { NewProjectIngestFlow, type PreSelectedTemplate } from '@/components/workspace/NewProjectIngestFlow';
import { AddToExistingProjectDialog } from '@/components/workspace/AddToExistingProjectDialog';
import type { TemplateObject } from '@/types/template.types';

// Page-level mode switch. `gallery` is the default; `new-project` shows the
// ingest flow with the chosen template pre-selected; the add-to-existing
// flow is a dialog (doesn't change the page mode).
type PageMode = 'gallery' | 'new-project';

interface AddToExistingState {
  template: TemplateObject;
  sourceProjectId: string;
}

export default function TemplatesPage() {
  const router = useRouter();
  const [mode, setMode] = useState<PageMode>('gallery');
  const [preSelected, setPreSelected] = useState<PreSelectedTemplate | null>(null);
  const [addToExistingState, setAddToExistingState] = useState<AddToExistingState | null>(null);

  const handleCreateNewProject = useCallback((template: TemplateObject, sourceProjectId: string) => {
    setPreSelected({
      _id: String(template._id ?? template.id),
      name: template.name,
      applyPrompt: (template as any).applyPrompt,
      // Carried through the ingest flow — used by post-confirm smart apply so
      // the new video inherits the built-in's actual composition.
      sourceProjectId,
    });
    setMode('new-project');
  }, []);

  const handleAddToExisting = useCallback((template: TemplateObject, sourceProjectId: string) => {
    setAddToExistingState({ template, sourceProjectId });
  }, []);

  const handleIngestCancel = useCallback(() => {
    setMode('gallery');
    setPreSelected(null);
  }, []);

  const handleIngestCreated = useCallback(
    (projectId: string, videoId: string) => {
      router.push(`/editor/${projectId}/${videoId}`);
    },
    [router],
  );

  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--bg-canvas)', overflow: 'hidden' }}>
      <WorkspaceSideNav />

      <main style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        {mode === 'gallery' ? (
          <>
            {/* Page header */}
            <div
              style={{
                height: 60, flexShrink: 0,
                display: 'flex', alignItems: 'center',
                padding: '0 32px',
                borderBottom: '1px solid var(--border-subtle)',
                background: 'var(--bg-overlay)',
              }}
            >
              <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                🎨 Templates
              </h1>
              <span style={{ fontSize: 12, color: 'var(--text-muted)', marginLeft: 16 }}>
                Browse and preview templates. Start a new project or add to an existing one.
              </span>
            </div>

            <TemplatesGallery
              onCreateNewProject={handleCreateNewProject}
              onAddToExistingProject={handleAddToExisting}
            />

            <AddToExistingProjectDialog
              template={addToExistingState?.template ?? null}
              sourceProjectId={addToExistingState?.sourceProjectId ?? null}
              open={!!addToExistingState}
              onClose={() => setAddToExistingState(null)}
            />
          </>
        ) : (
          <div style={{ flex: 1, overflowY: 'auto', padding: '40px 0' }}>
            <div style={{ maxWidth: 1100, margin: '0 auto', padding: '0 32px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 40 }}>
                <h1 style={{ fontSize: 28, fontWeight: 700, color: 'var(--text-primary)' }}>New Project</h1>
                <Button variant="secondary" onClick={handleIngestCancel}>
                  Cancel
                </Button>
              </div>

              <NewProjectIngestFlow
                preSelectedTemplate={preSelected ?? undefined}
                onCancel={handleIngestCancel}
                onCreated={handleIngestCreated}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
