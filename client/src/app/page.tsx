'use client';

import React, { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { connectSocket, disconnectSocket, joinJobRoom, onJobProgress, onJobCompleted, onJobFailed } from '../lib/socket';
import { api } from '@/lib/api';
import { FileDropzone } from '../components/upload/FileDropzone';
import { RecentProjectsList } from '../components/home/RecentProjectsList';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';

const FEATURES = [
  { icon: '🧠', title: 'AI Ingestion', desc: 'Upload PDF or Excel. Gemini 1.5 Pro extracts departments, roles, and names into structured JSON.' },
  { icon: '⚡', title: 'Virtualized Editor', desc: 'Edit 10,000+ entries in real time. CSS variables update styles instantly — no rerenders.' },
  { icon: '🎬', title: 'Parallel Rendering', desc: 'BullMQ splits your credits into 60-second chunks rendered simultaneously across workers.' },
  { icon: '🎭', title: 'Director\'s Assistant', desc: 'Describe a genre or mood. The AI generates a matching template via function calling.' },
];

export default function DashboardPage() {
  const router = useRouter();
  const [parseJobId, setParseJobId] = useState<string | null>(null);
  const [parseStatus, setParseStatus] = useState<'idle' | 'parsing' | 'done'>('idle');
  const [progress, setProgress] = useState(0);
  const [progressMessage, setProgressMessage] = useState('AI is parsing your crew list...');
  
  const [projects, setProjects] = useState<any[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(true);

  const fetchProjects = useCallback(async () => {
    try {
      const data = await api.credits.list();
      setProjects(data.credits);
    } catch (e) {
      console.error('Failed to fetch projects', e);
    } finally {
      setIsLoadingProjects(false);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleJobStarted = useCallback((creditId: string, jobId: string) => {
    setParseJobId(jobId);
    setParseStatus('parsing');
    setProgress(5);

    connectSocket();
    joinJobRoom(jobId);

    const offProgress = onJobProgress((data) => {
      setProgress(data.progress);
      if (data.message) setProgressMessage(data.message);
    });

    const offCompleted = onJobCompleted(() => {
      setProgress(100);
      setProgressMessage('Parsing complete! Redirecting...');
      offProgress();
      offCompleted();
      offFailed();
      setTimeout(() => {
        disconnectSocket();
        router.push(`/editor/${creditId}`);
      }, 800);
    });

    const offFailed = onJobFailed((data) => {
      setParseStatus('idle');
      alert(`Parsing failed: ${data.error || 'Unknown error'}`);
      offProgress();
      offCompleted();
      offFailed();
      disconnectSocket();
    });
  }, [router]);

  const handleMockLoaded = useCallback((creditId: string) => {
    router.push(`/editor/${creditId}`);
  }, [router]);

  return (
    <main style={{ minHeight: '100vh', background: 'var(--bg-canvas)', paddingBottom: 60 }}>
      {/* Ambient glow */}
      <div style={{
        position: 'fixed', top: -200, left: '50%', transform: 'translateX(-50%)',
        width: 800, height: 400,
        background: 'radial-gradient(ellipse, rgba(201,168,76,0.06) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />

      {/* Nav */}
      <nav style={{
        position: 'sticky', top: 0, zIndex: 40,
        padding: '0 40px', height: 60,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        borderBottom: '1px solid var(--border-subtle)',
        background: 'var(--bg-overlay)',
        backdropFilter: 'blur(20px)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 32, height: 32, borderRadius: 'var(--r-sm)', background: 'linear-gradient(135deg, var(--gold-40), var(--gold-30))', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16 }}>
            🎬
          </div>
          <span style={{ fontSize: 18, fontWeight: 600, color: 'var(--text-primary)', letterSpacing: '0.06em' }}>
            CineCredit
          </span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Badge variant="gold">Pro Plan</Badge>
        </div>
      </nav>

      <div style={{ maxWidth: 960, margin: '0 auto', padding: '0 24px' }}>

        {/* Hero */}
        <section style={{ textAlign: 'center', padding: '80px 0 60px' }}>
          <div style={{ marginBottom: 24 }}>
            <Badge variant="gold" className="text-xs">
              ✨ Powered by Gemini 1.5 Pro · Remotion · BullMQ
            </Badge>
          </div>
          <h1 style={{
            fontSize: 'clamp(36px, 6vw, 64px)',
            fontWeight: 700,
            lineHeight: 1.15,
            marginBottom: 24,
            background: 'linear-gradient(180deg, var(--text-primary) 0%, var(--text-secondary) 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
          }}>
            Cinema-Quality Credits,<br />
            <span className="text-gold-shimmer">Produced in Minutes</span>
          </h1>
          <p style={{ fontSize: 18, color: 'var(--text-secondary)', maxWidth: 560, margin: '0 auto 48px', lineHeight: 1.7 }}>
            Upload your crew list. Our AI parses, layouts, and renders it into broadcast‑ready
            movie credits — automatically.
          </p>
        </section>

        {/* Upload Section */}
        <section style={{ marginBottom: 80 }}>
          <div style={{
            background: 'var(--bg-card)',
            borderRadius: 'var(--r-xl)',
            border: '1px solid var(--border-subtle)',
            padding: 40,
            boxShadow: 'var(--shadow-lg)',
          }}>
            {parseStatus === 'parsing' ? (
              <div style={{ textAlign: 'center', padding: '40px 0' }}>
                <div style={{ fontSize: 48, marginBottom: 20 }}>🧠</div>
                <p style={{ fontFamily: 'Cinzel, serif', fontSize: 20, color: 'var(--text-primary)', marginBottom: 12 }}>
                  {progressMessage} <span style={{ color: 'var(--gold-30)', fontSize: 16 }}>({progress}%)</span>
                </p>
                <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>Job ID: {parseJobId}</p>
                <div style={{ maxWidth: 400, margin: '0 auto' }}>
                  <Progress value={progress} className="[&_[data-slot=progress-track]]:bg-[var(--bg-elevated)] [&_[data-slot=progress-indicator]]:bg-gradient-to-r [&_[data-slot=progress-indicator]]:from-gold-40 [&_[data-slot=progress-indicator]]:to-gold-20" />
                </div>
              </div>
            ) : (
              <FileDropzone onJobStarted={handleJobStarted} onMockLoaded={handleMockLoaded} />
            )}
          </div>
        </section>

        {/* Recent Projects Section */}
        <RecentProjectsList projects={projects} isLoading={isLoadingProjects} />

        {/* Features */}
        <section style={{ marginBottom: 80 }}>
          <h2 style={{ fontSize: 20, textAlign: 'center', color: 'var(--text-primary)', marginBottom: 40 }}>
            Built for Every Scale
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 16 }}>
            {FEATURES.map((f) => (
              <div key={f.title} style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--r-lg)',
                padding: 24,
                overflow: 'hidden',
              }}>
                <div style={{ fontSize: 28, marginBottom: 14 }}>{f.icon}</div>
                <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8 }}>{f.title}</p>
                <p style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

      </div>
    </main>
  );
}
