'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../../lib/api';
import { useTemplateStore } from '../../store/templateStore';
import { useProjectStore } from '../../store/projectStore';
import { useCreditsStore } from '../../store/creditsStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { LivePreview } from '../editor/LivePreview';
import { mergeTemplate } from '@shared/utils/mergeTemplate';
import { ChatActionType } from '@shared/types/chat.types';
import type { ProjectSchema } from '@shared/types/project.types';
import type { TemplateObject, LayoutResult } from '../../types/template.types';

interface HumanInputOption {
  label: string;
  description: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  appliedTemplate?: boolean;
  creditsUsed?: number;
  humanInputContext?: {
    reason: string;
    options: HumanInputOption[];
    suggestion?: Record<string, unknown>;
  };
}

interface SessionMeta {
  _id: string;
  title: string;
  createdAt: string;
  totalCreditsUsed: number;
}

const GREETING: ChatMessage = {
  id: '0',
  role: 'assistant',
  content: "🎬 Hello, Director. Describe the mood or genre of your film, and I'll generate a matching credits template instantly.",
  timestamp: new Date(),
};

const SUGGESTIONS = [
  'Make a spooky horror template',
  'Create a romantic, elegant style',
  'Design a futuristic sci-fi look',
  'Classic Hollywood golden era',
  'Dark neo-noir thriller style',
];

export interface DirectorAssistantProps {
  projectId?: string;
  videoId?: string;
  customTemplate?: TemplateObject | null;
  customLayout?: LayoutResult | null;
  elapsed: number;
  isPlaying: boolean;
  setElapsed: React.Dispatch<React.SetStateAction<number>>;
  setIsPlaying: (v: boolean) => void;
}

export function DirectorAssistant({
  projectId, videoId,
  customTemplate, customLayout,
  elapsed, isPlaying, setElapsed, setIsPlaying,
}: DirectorAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([GREETING]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Session management
  const [sessions, setSessions] = useState<SessionMeta[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [totalCredits, setTotalCredits] = useState(0);
  const [sessionsLoaded, setSessionsLoaded] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { template, setTemplate, syncCssVars } = useTemplateStore();
  const { setProject, updateTemplateModifications, project } = useProjectStore();
  const { setSchema } = useCreditsStore();

  // Auto-scroll messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Load sessions on mount (only if projectId + videoId are provided)
  useEffect(() => {
    if (!projectId || !videoId) return;
    api.chat.listSessions(projectId, videoId)
      .then(({ sessions: list }) => {
        setSessions(list);
        setSessionsLoaded(true);
        if (list.length > 0) {
          loadSession(list[0]._id);
        } else {
          handleNewSession();
        }
      })
      .catch(() => setSessionsLoaded(true)); // graceful degradation
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, videoId]);

  async function loadSession(id: string) {
    try {
      const { session } = await api.chat.getSession(id);
      setSessionId(id);
      setTotalCredits(session.totalCreditsUsed ?? 0);
      setMessages(
        session.messages?.length > 0
          ? session.messages.map((m: any) => ({
              id: String(m.timestamp),
              role: m.role as 'user' | 'assistant',
              content: m.content,
              timestamp: new Date(m.timestamp),
              appliedTemplate: !!m.appliedTemplateId,
              creditsUsed: m.creditsUsed ?? 0,
            }))
          : [GREETING]
      );
    } catch {
      // Keep existing messages if load fails
    }
  }

  async function handleNewSession() {
    if (!projectId || !videoId) return;
    try {
      const { session } = await api.chat.createSession({ projectId, videoId });
      setSessions(prev => [session, ...prev]);
      setSessionId(session._id);
      setTotalCredits(0);
      setMessages([GREETING]);
    } catch {
      // No-op — chat still works in-memory
    }
  }

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userMsg: ChatMessage = { id: Date.now().toString(), role: 'user', content: text, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      let result: any;

      if (sessionId && projectId && videoId) {
        // Persistent path — uses full conversation history
        result = await api.chat.sendMessage(sessionId, text, projectId, videoId);
        setTotalCredits(c => c + (result.creditsUsed ?? 0));
        // Refresh sessions list (title may have been updated)
        api.chat.listSessions(projectId, videoId)
          .then(({ sessions: list }) => setSessions(list))
          .catch(() => {});
      } else {
        // Fallback: stateless path (no projectId / session)
        result = await api.ingest.chat(text, projectId, videoId);
      }

      if (result.actionType === ChatActionType.HUMAN_INPUT_REQUIRED) {
        // Execution was blocked — no state changes, just show the options
      } else if (result.actionType === ChatActionType.MODIFICATIONS_UPDATED) {
        const activeVideo = project?.videos?.find((v: any) => (v._id || v.id) === videoId);
        const existingMods: any = (activeVideo?.templateModifications as any) ?? {};
        const incoming: any = result.modifications ?? {};

        // Deep-merge incoming modifications with existing ones (nested objects preserved)
        const fullMods: any = {
          ...existingMods,
          ...incoming,
          ...(incoming.colors  ? { colors:  { ...(existingMods.colors  ?? {}), ...incoming.colors  } } : {}),
          ...(incoming.fonts   ? { fonts:   { ...(existingMods.fonts   ?? {}), ...incoming.fonts   } } : {}),
          ...(incoming.spacing ? { spacing: { ...(existingMods.spacing ?? {}), ...incoming.spacing } } : {}),
          ...(incoming.layout  ? { layout:  { ...(existingMods.layout  ?? {}), ...incoming.layout  } } : {}),
        };

        updateTemplateModifications(fullMods);

        // Recompute the complete merged template and push it into the template store
        if (template) {
          const merged = mergeTemplate(template, fullMods);
          setTemplate(merged);
          syncCssVars(merged);
        }

        if (result.project) setProject(result.project as ProjectSchema);
      } else if (result.actionType === ChatActionType.OVERRIDES_UPDATED) {
        // Override mutations don't touch the template — only sync project state
        if (result.project) setProject(result.project as ProjectSchema);
      } else if (result.actionType === ChatActionType.CREDITS_UPDATED) {
        // Credit mutations: sync project state and refresh the credit schema so the preview updates
        if (result.project) setProject(result.project as ProjectSchema);
        if (result.credit) setSchema(result.credit as any);
      } else {
        // TEMPLATE_CREATED — replace base template and clear any stale css vars
        setTemplate(result.template as any);
        syncCssVars();
        if (result.project) setProject(result.project as ProjectSchema);
      }

      const isHITL = result.actionType === ChatActionType.HUMAN_INPUT_REQUIRED;
      const assistantMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: isHITL
          ? `⚠️ ${result.message}`
          : result.actionType === ChatActionType.MODIFICATIONS_UPDATED
            ? `✨ ${result.message}`
            : `✨ ${result.message}\n\nA new video deliverable has been added to your project with this style.`,
        timestamp: new Date(),
        appliedTemplate: result.actionType === ChatActionType.TEMPLATE_CREATED,
        creditsUsed: result.creditsUsed ?? 0,
        humanInputContext: result.humanInputContext
          ? {
              reason: result.humanInputContext.reason,
              options: result.humanInputContext.options,
              suggestion: result.humanInputContext.suggestion,
            }
          : undefined,
      };
      setMessages(prev => [...prev, assistantMsg]);
    } catch (e) {
      setMessages(prev => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          role: 'assistant',
          content: `❌ ${e instanceof Error ? e.message : 'Failed to generate template. Please try again.'}`,
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, sessionId, projectId, videoId, template, project, setTemplate, syncCssVars, updateTemplateModifications, setProject, setSchema]);

  const messageCount = messages.filter(m => m.role === 'user').length;

  // ── Portal content ─────────────────────────────────────────────────────────
  const portal = isOpen ? createPortal(
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      backdropFilter: 'blur(24px)', WebkitBackdropFilter: 'blur(24px)',
      background: 'rgba(0,0,0,0.75)',
      display: 'flex', flexDirection: 'column',
    }}>
      {/* ── Header bar ── */}
      <div style={{
        height: 52, flexShrink: 0,
        display: 'flex', alignItems: 'center', gap: 14, padding: '0 24px',
        borderBottom: '1px solid var(--border-subtle)',
        background: 'var(--bg-overlay)',
      }}>
        <button
          onClick={() => setIsOpen(false)}
          style={{ fontSize: 13, color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', padding: '4px 8px', borderRadius: 'var(--r-sm)' }}
        >
          ← Close
        </button>
        <div style={{ width: 1, height: 20, background: 'var(--border-subtle)' }} />
        <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>🎭 Director&apos;s Assistant</span>
        {totalCredits > 0 && (
          <span style={{ fontSize: 10, color: 'var(--text-muted)', marginLeft: 4 }}>
            {totalCredits.toLocaleString()} tokens used this session
          </span>
        )}
      </div>

      {/* ── Split body ── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>

        {/* LEFT 70%: Live Preview */}
        <div style={{
          width: '70%', padding: 24,
          display: 'flex', flexDirection: 'column', gap: 0,
          overflow: 'auto',
          borderRight: '1px solid var(--border-subtle)',
        }}>
          <LivePreview
            customTemplate={customTemplate}
            customLayout={customLayout}
            elapsed={elapsed}
            isPlaying={isPlaying}
            setElapsed={setElapsed}
            setIsPlaying={setIsPlaying}
            showScrubber={true}
          />
        </div>

        {/* RIGHT 30%: Chat */}
        <div style={{ width: '30%', minWidth: 320, display: 'flex', flexDirection: 'column', background: 'var(--bg-canvas)' }}>

          {/* Session switcher */}
          {sessionsLoaded && (
            <div style={{
              padding: '10px 14px', flexShrink: 0,
              borderBottom: '1px solid var(--border-subtle)',
              display: 'flex', gap: 8, alignItems: 'center',
            }}>
              <select
                value={sessionId ?? ''}
                onChange={e => loadSession(e.target.value)}
                style={{
                  flex: 1, fontSize: 11, padding: '5px 8px',
                  background: 'var(--bg-input)', border: '1px solid var(--border-subtle)',
                  color: 'var(--text-primary)', borderRadius: 'var(--r-sm)', outline: 'none',
                }}
              >
                {sessions.map(s => (
                  <option key={s._id} value={s._id}>
                    {s.title} · {new Date(s.createdAt).toLocaleDateString()}
                  </option>
                ))}
                {sessions.length === 0 && <option value="">No sessions yet</option>}
              </select>
              <button
                onClick={handleNewSession}
                title="New conversation"
                style={{
                  padding: '5px 12px', fontSize: 11, fontWeight: 600,
                  border: '1px solid var(--border-gold)', borderRadius: 'var(--r-sm)',
                  background: 'var(--gold-glow)', color: 'var(--gold-20)', cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                + New
              </button>
            </div>
          )}

          {/* Messages */}
          <div style={{ flex: 1, padding: '16px 16px 8px', overflowY: 'auto' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {messages.map((msg, index) => (
                <div key={index} style={{ display: 'flex', flexDirection: 'column', alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                  <div style={{
                    maxWidth: '88%', padding: '10px 14px',
                    fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.5,
                    whiteSpace: 'pre-wrap',
                    borderRadius: msg.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                    background: msg.role === 'user' ? 'var(--gold-glow)' : 'var(--bg-elevated)',
                    border: `1px solid ${msg.role === 'user' ? 'var(--border-gold)' : 'var(--border-subtle)'}`,
                  }}>
                    {msg.content}
                    {msg.humanInputContext && (
                      <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {msg.humanInputContext.options.map(opt => (
                          <button
                            key={opt.label}
                            onClick={() => sendMessage(opt.label)}
                            disabled={isLoading}
                            style={{
                              padding: '7px 12px', fontSize: 11, textAlign: 'left',
                              background: 'var(--bg-canvas)', border: '1px solid var(--border-subtle)',
                              borderRadius: 'var(--r-sm)', cursor: 'pointer', color: 'var(--text-primary)',
                              opacity: isLoading ? 0.5 : 1,
                            }}
                          >
                            <span style={{ fontWeight: 600, display: 'block' }}>{opt.label}</span>
                            <span style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 2, display: 'block' }}>
                              {opt.description}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {msg.appliedTemplate && (
                      <div style={{
                        marginTop: 8, padding: '4px 8px', borderRadius: 'var(--r-sm)',
                        background: 'var(--success-bg)', border: '1px solid rgba(74,184,160,0.2)',
                        fontSize: 11, color: 'var(--success)',
                      }}>
                        ✓ New video deliverable added
                      </div>
                    )}
                    {msg.role === 'assistant' && (msg.creditsUsed ?? 0) > 0 && (
                      <div style={{ marginTop: 6, fontSize: 9, color: 'var(--text-muted)', textAlign: 'right' }}>
                        ~{(msg.creditsUsed ?? 0).toLocaleString()} tokens
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {isLoading && (
                <div style={{
                  display: 'flex', gap: 4, padding: '10px 14px',
                  background: 'var(--bg-elevated)', borderRadius: '14px 14px 14px 4px',
                  width: 'fit-content', border: '1px solid var(--border-subtle)',
                }}>
                  {[0, 1, 2].map(i => (
                    <div key={i} className="animate-pulse-gold" style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--gold-30)', animationDelay: `${i * 0.2}s` }} />
                  ))}
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
          </div>

          {/* Suggestions (only on fresh/empty chat) */}
          {messages.length === 1 && (
            <div style={{ padding: '0 14px 10px', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {SUGGESTIONS.map(s => (
                <Button key={s} variant="ghost" size="sm" className="text-[11px]" onClick={() => sendMessage(s)}>
                  {s}
                </Button>
              ))}
            </div>
          )}

          {/* Input */}
          <div style={{ padding: '12px 14px', borderTop: '1px solid var(--border-subtle)', display: 'flex', gap: 8, flexShrink: 0 }}>
            <Input
              placeholder="Describe the mood, genre, or style..."
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage(input)}
              disabled={isLoading}
              style={{ flex: 1, background: 'var(--bg-elevated)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}
            />
            <Button variant="gold" size="icon" onClick={() => sendMessage(input)} disabled={isLoading || !input.trim()}>
              ↑
            </Button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  ) : null;

  return (
    <>
      <Button
        id="director-assistant-toggle"
        variant="secondary"
        onClick={() => setIsOpen(v => !v)}
        style={{ gap: 8 }}
      >
        <span>🎭</span>
        <span>Director&apos;s Assistant</span>
        {messageCount > 0 && (
          <Badge variant="gold" className="text-[9px]">{messageCount}</Badge>
        )}
      </Button>
      {portal}
    </>
  );
}
