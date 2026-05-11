'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { api } from '../../lib/api';
import { useTemplateStore } from '../../store/templateStore';
import { useProjectStore } from '../../store/projectStore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import type { ProjectSchema } from '@shared/types/project.types';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  appliedTemplate?: boolean;
}

const SUGGESTIONS = [
  'Make a spooky horror template',
  'Create a romantic, elegant style',
  'Design a futuristic sci-fi look',
  'Classic Hollywood golden era',
  'Dark neo-noir thriller style',
];

export function DirectorAssistant({ projectId, videoId }: { projectId?: string; videoId?: string }) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '0',
      role: 'assistant',
      content: '🎬 Hello, Director. Describe the mood or genre of your film, and I\'ll generate a matching credits template instantly.',
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { setTemplate, syncCssVars } = useTemplateStore();
  const { setProject } = useProjectStore();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isLoading) return;

    const userMsg: Message = { id: Date.now().toString(), role: 'user', content: text, timestamp: new Date() };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      const result = await api.ingest.chat(text, projectId, videoId);

      // Update template store with the generated template
      setTemplate(result.template as any);
      syncCssVars();

      // Refresh project store to reflect the new VideoDeliverable
      if (result.project) {
        setProject(result.project as ProjectSchema);
      }

      const assistantMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `✨ ${result.message}\n\nA new video deliverable has been added to your project with this style.`,
        timestamp: new Date(),
        appliedTemplate: true,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (e) {
      const errorMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: `❌ ${e instanceof Error ? e.message : 'Failed to generate template. Please try again.'}`,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, projectId, videoId, setTemplate, syncCssVars, setProject]);

  return (
    <div style={{ position: 'relative' }}>
      {/* Toggle Button */}
      <Button
        id="director-assistant-toggle"
        variant="secondary"
        onClick={() => setIsOpen((v) => !v)}
        style={{ gap: 8 }}
      >
        <span>🎭</span>
        <span>Director&apos;s Assistant</span>
        {messages.length > 1 && (
          <Badge variant="gold" className="text-[9px]">{messages.length - 1}</Badge>
        )}
      </Button>

      {/* Chat Panel */}
      {isOpen && (
        <div className='bg-cinema-glass backdrop-blur-lg backdrop-saturate-150 border border-cinema-border-subtle animate-fade-in' style={{
          position: 'absolute', top: '100%', right: 0, marginTop: 8,
          width: 380, maxHeight: 480,
          display: 'flex', flexDirection: 'column',
          borderRadius: 'var(--r-xl)',
          border: '1px solid var(--border-gold)',
          zIndex: 50,
          boxShadow: 'var(--shadow-lg), var(--shadow-gold)',
        }} >
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', borderRadius: 'inherit' }}>
            {/* Header */}
            <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 32, height: 32, borderRadius: '50%',
                background: 'var(--gold-glow)', border: '1px solid var(--border-gold)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                🎭
              </div>
              <div>
                <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>Director&apos;s Assistant</p>
                <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>AI-powered template generation</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setIsOpen(false)} style={{ marginLeft: 'auto' }}>✕</Button>
            </div>

            {/* Messages */}
            <div style={{ flex: 1, padding: 16, overflowY: 'auto' }} className="scroll-area">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {messages.map((msg) => (
                  <div key={msg.id} style={{ display: 'flex', flexDirection: 'column', alignItems: msg.role === 'user' ? 'flex-end' : 'flex-start' }}>
                    <div style={{
                      maxWidth: '85%', padding: '10px 14px',
                      fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.5,
                      whiteSpace: 'pre-wrap',
                      borderRadius: msg.role === 'user' ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                      background: msg.role === 'user' ? 'var(--gold-glow)' : 'var(--bg-elevated)',
                      border: `1px solid ${msg.role === 'user' ? 'var(--border-gold)' : 'var(--border-subtle)'}`,
                    }}>
                      {msg.content}
                      {msg.appliedTemplate && (
                        <div style={{
                          marginTop: 8, padding: '4px 8px', borderRadius: 'var(--r-sm)',
                          background: 'var(--success-bg)', border: '1px solid rgba(74,184,160,0.2)',
                          fontSize: 11, color: 'var(--success)',
                        }}>
                          ✓ New video deliverable added to your project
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
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="animate-pulse-gold" style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--gold-30)', animationDelay: `${i * 0.2}s` }} />
                    ))}
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Suggestions */}
            {messages.length === 1 && (
              <div style={{ padding: '0 16px 12px', display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {SUGGESTIONS.map((s) => (
                  <Button key={s} variant="ghost" size="sm" className="text-[11px]" onClick={() => sendMessage(s)}>
                    {s}
                  </Button>
                ))}
              </div>
            )}

            {/* Input */}
            <div style={{ padding: '12px 16px', borderTop: '1px solid var(--border-subtle)', display: 'flex', gap: 8 }}>
              <Input
                id="director-assistant-input"
                placeholder="Describe the mood, genre, or style..."
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage(input)}
                disabled={isLoading}
                style={{ flex: 1, background: 'var(--bg-elevated)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}
              />
              <Button id="director-assistant-send" variant="gold" size="icon" onClick={() => sendMessage(input)} disabled={isLoading || !input.trim()}>
                ↑
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
