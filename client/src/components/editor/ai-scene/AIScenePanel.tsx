'use client';

import React, { useState, useEffect, useRef } from 'react';
import type { AIHTMLConfig } from '@shared/types/project.types';
import { useProjectStore } from '../../../store/projectStore';
import { useAISceneGeneration } from './useAISceneGeneration';

function formatRelativeTime(ts: number): string {
  const diffMs = Date.now() - ts;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

const PRESET_PROMPTS = [
  'Drifting starfield title in gold serif lettering',
  'Neon glow main title with electric blue pulses',
  'Elegant special-thanks panel on dark linen texture',
  'Studio logo reveal with a slow spinning reel',
];

const sectionStyle: React.CSSProperties = {
  padding: '12px 16px',
  borderBottom: '1px solid var(--border-subtle)',
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
};

const labelStyle: React.CSSProperties = {
  fontSize: 10,
  fontWeight: 600,
  color: 'var(--text-muted)',
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '5px 9px',
  fontSize: 12,
  background: 'var(--bg-input)',
  border: '1px solid var(--border-subtle)',
  borderRadius: 'var(--r-sm)',
  color: 'var(--text-primary)',
  outline: 'none',
};

interface AIScenePanelProps {
  target: { id: string; kind: 'sequence' | 'overlay'; htmlConfig?: AIHTMLConfig };
  projectId: string;
  videoId: string;
}

export function AIScenePanel({ target, projectId, videoId }: AIScenePanelProps) {
  const { updateSequence, updateFreeElement } = useProjectStore();
  const { isGenerating, error, generate, isRefining, refineError, refine } = useAISceneGeneration();

  const [prompt, setPrompt] = useState(target.htmlConfig?.prompt ?? '');
  const [refineInput, setRefineInput] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Sync prompt when a different ai-html target is selected
  useEffect(() => {
    setPrompt(target.htmlConfig?.prompt ?? '');
    setRefineInput('');
  }, [target.id, target.kind]);

  // Auto-scroll chat to bottom when history grows
  const chatHistory = target.htmlConfig?.chatHistory ?? [];
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatHistory.length, isRefining]);

  function persistPrompt(value: string) {
    const next = { ...(target.htmlConfig ?? { html: '' }), prompt: value };
    if (target.kind === 'sequence') updateSequence(target.id, { htmlConfig: next });
    else updateFreeElement(target.id, { htmlConfig: next });
  }

  function applyPreset(preset: string) {
    setPrompt(preset);
    persistPrompt(preset);
  }

  async function handleRegenerate() {
    const trimmed = prompt.trim();
    if (!trimmed) return;
    persistPrompt(trimmed);
    await generate({ projectId, videoId, target: { kind: target.kind, id: target.id }, prompt: trimmed });
  }

  async function handleRefine() {
    const msg = refineInput.trim();
    if (!msg || isRefining) return;
    setRefineInput('');
    await refine({ projectId, videoId, target: { kind: target.kind, id: target.id }, message: msg });
  }

  const hasHtml = !!(target.htmlConfig?.html);
  const history = target.htmlConfig?.history ?? [];

  function restoreVersion(entry: { html: string; prompt?: string; timestamp: number }) {
    const next: AIHTMLConfig = {
      ...(target.htmlConfig ?? { html: '' }),
      html: entry.html,
      prompt: entry.prompt ?? target.htmlConfig?.prompt,
    };
    if (target.kind === 'sequence') updateSequence(target.id, { htmlConfig: next });
    else updateFreeElement(target.id, { htmlConfig: next });
  }

  return (
    <>
      {/* Header */}
      <div style={{ ...sectionStyle, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: 'rgba(192,132,252,0.95)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
          AI Scene
        </span>
        <span style={{
          fontSize: 9, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase',
          padding: '2px 6px', borderRadius: 4,
          background: hasHtml ? 'rgba(168,85,247,0.18)' : 'rgba(255,255,255,0.06)',
          color: hasHtml ? 'rgba(192,132,252,0.9)' : 'var(--text-muted)',
          border: `1px solid ${hasHtml ? 'rgba(168,85,247,0.4)' : 'var(--border-subtle)'}`,
        }}>
          {hasHtml ? 'GENERATED' : 'EMPTY'}
        </span>
      </div>

      {/* Describe the scene */}
      <div style={sectionStyle}>
        <span style={labelStyle}>Describe the scene</span>
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onBlur={() => persistPrompt(prompt)}
          placeholder="e.g. Drifting starfield in gold serif lettering..."
          rows={3}
          style={{ ...inputStyle, resize: 'vertical', lineHeight: 1.5, fontFamily: 'inherit' }}
        />
        {/* Preset chips */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 2 }}>
          {PRESET_PROMPTS.map((p) => (
            <button
              key={p}
              onClick={() => applyPreset(p)}
              style={{
                fontSize: 10, padding: '3px 8px', borderRadius: 10, cursor: 'pointer',
                background: prompt === p ? 'rgba(168,85,247,0.2)' : 'rgba(255,255,255,0.05)',
                border: `1px solid ${prompt === p ? 'rgba(168,85,247,0.5)' : 'var(--border-subtle)'}`,
                color: prompt === p ? 'rgba(192,132,252,0.95)' : 'var(--text-muted)',
                transition: 'all 0.15s',
              }}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Generate error */}
      {error && (
        <div style={{ ...sectionStyle, background: 'rgba(239,68,68,0.08)', borderColor: 'rgba(239,68,68,0.2)' }}>
          <span style={{ fontSize: 11, color: 'rgba(252,165,165,0.9)' }}>{error}</span>
        </div>
      )}

      {/* Regenerate button */}
      <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--border-subtle)' }}>
        <button
          onClick={handleRegenerate}
          disabled={isGenerating || !prompt.trim()}
          title={hasHtml && chatHistory.length > 0 ? 'Resets chat history and generates a new scene' : undefined}
          style={{
            width: '100%', padding: '8px 0', fontSize: 12, fontWeight: 600,
            cursor: isGenerating || !prompt.trim() ? 'not-allowed' : 'pointer',
            borderRadius: 'var(--r-sm)', border: '1px solid rgba(168,85,247,0.5)',
            background: isGenerating ? 'rgba(168,85,247,0.08)' : 'rgba(168,85,247,0.18)',
            color: isGenerating ? 'rgba(192,132,252,0.5)' : 'rgba(192,132,252,0.95)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            transition: 'all 0.15s',
          }}
        >
          {isGenerating ? (
            <>
              <span style={{ display: 'inline-block', width: 10, height: 10, border: '2px solid rgba(192,132,252,0.4)', borderTopColor: 'rgba(192,132,252,0.9)', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
              Generating…
            </>
          ) : (
            <>✦ {hasHtml ? 'Regenerate' : 'Generate Scene'}</>
          )}
        </button>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>

      {/* Refine Scene chat — only shown when a scene exists */}
      {hasHtml && (
        <div style={{ ...sectionStyle, borderBottom: 'none', gap: 10 }}>
          <span style={{ ...labelStyle, color: 'rgba(192,132,252,0.7)' }}>✦ Refine Scene</span>

          {/* Chat history */}
          <div
            ref={chatScrollRef}
            style={{
              display: 'flex', flexDirection: 'column', gap: 6,
              maxHeight: 220, overflowY: 'auto',
              padding: chatHistory.length > 0 || isRefining ? '6px 0' : 0,
            }}
          >
            {chatHistory.length === 0 && !isRefining && (
              <span style={{ fontSize: 11, color: 'var(--text-muted)', fontStyle: 'italic' }}>
                Describe a change to refine the generated scene.
              </span>
            )}

            {chatHistory.map((msg, i) => (
              <div
                key={i}
                style={{
                  alignSelf: msg.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '90%',
                  padding: '5px 9px',
                  borderRadius: msg.role === 'user' ? '10px 10px 2px 10px' : '10px 10px 10px 2px',
                  fontSize: 11,
                  lineHeight: 1.5,
                  background: msg.role === 'user' ? 'rgba(168,85,247,0.14)' : 'rgba(255,255,255,0.05)',
                  border: `1px solid ${msg.role === 'user' ? 'rgba(168,85,247,0.3)' : 'rgba(255,255,255,0.08)'}`,
                  color: msg.role === 'user' ? 'rgba(192,132,252,0.95)' : 'var(--text-muted)',
                }}
              >
                {msg.text}
              </div>
            ))}

            {isRefining && (
              <div style={{
                alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 6,
                padding: '5px 9px', borderRadius: '10px 10px 10px 2px',
                fontSize: 11, color: 'var(--text-muted)',
                background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)',
              }}>
                <span style={{ display: 'inline-block', width: 8, height: 8, border: '1.5px solid rgba(192,132,252,0.3)', borderTopColor: 'rgba(192,132,252,0.8)', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
                Refining…
              </div>
            )}
          </div>

          {/* Refine error */}
          {refineError && (
            <div style={{ padding: '5px 9px', borderRadius: 6, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)' }}>
              <span style={{ fontSize: 11, color: 'rgba(252,165,165,0.9)' }}>{refineError}</span>
            </div>
          )}

          {/* Input row */}
          <div style={{ display: 'flex', gap: 6 }}>
            <input
              value={refineInput}
              onChange={(e) => setRefineInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleRefine(); } }}
              placeholder="Describe a change…"
              disabled={isRefining || isGenerating}
              style={{
                flex: 1, padding: '5px 9px', fontSize: 11,
                background: 'var(--bg-input)', border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--r-sm)', color: 'var(--text-primary)', outline: 'none',
                opacity: isRefining || isGenerating ? 0.5 : 1,
              }}
            />
            <button
              onClick={handleRefine}
              disabled={isRefining || isGenerating || !refineInput.trim()}
              style={{
                padding: '5px 10px', fontSize: 11, fontWeight: 600,
                cursor: isRefining || isGenerating || !refineInput.trim() ? 'not-allowed' : 'pointer',
                borderRadius: 'var(--r-sm)', border: '1px solid rgba(168,85,247,0.4)',
                background: 'rgba(168,85,247,0.15)', color: 'rgba(192,132,252,0.9)',
                opacity: isRefining || isGenerating || !refineInput.trim() ? 0.5 : 1,
                transition: 'all 0.15s', whiteSpace: 'nowrap',
              }}
            >
              Send →
            </button>
          </div>

          <span style={{ fontSize: 9, color: 'var(--text-muted)', opacity: 0.6 }}>
            Press Enter to send · Regenerate resets chat
          </span>
        </div>
      )}

      {/* Generated HTML status — only shown when no chat section */}
      {!hasHtml && (
        <div style={{ ...sectionStyle, borderBottom: 'none' }}>
          <span style={labelStyle}>Status</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontSize: 14, color: 'var(--text-muted)' }}>–</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Not yet generated</span>
          </div>
        </div>
      )}

      {/* Version history */}
      {history.length > 0 && (
        <div style={{ ...sectionStyle, borderBottom: 'none', gap: 6 }}>
          <button
            onClick={() => setShowHistory(h => !h)}
            style={{
              display: 'flex', alignItems: 'center', gap: 6, background: 'none',
              border: 'none', cursor: 'pointer', padding: 0,
            }}
          >
            <span style={labelStyle}>Version History</span>
            <span style={{ fontSize: 9, color: 'var(--text-muted)', background: 'rgba(255,255,255,0.07)', padding: '1px 5px', borderRadius: 8 }}>{history.length}</span>
            <span style={{ fontSize: 9, color: 'var(--text-muted)', marginLeft: 'auto' }}>{showHistory ? '▲' : '▼'}</span>
          </button>

          {showHistory && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 2 }}>
              {history.map((entry, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 6,
                    padding: '5px 8px', borderRadius: 6,
                    background: 'rgba(255,255,255,0.04)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ fontSize: 10, color: 'var(--text-primary)', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {entry.prompt ?? 'Scene'}
                    </span>
                    <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>{formatRelativeTime(entry.timestamp)}</span>
                  </div>
                  <button
                    onClick={() => restoreVersion(entry)}
                    style={{
                      fontSize: 9, padding: '3px 7px', borderRadius: 4, cursor: 'pointer',
                      border: '1px solid rgba(168,85,247,0.35)',
                      background: 'rgba(168,85,247,0.1)', color: 'rgba(192,132,252,0.9)',
                      whiteSpace: 'nowrap', flexShrink: 0,
                    }}
                  >
                    Restore
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
