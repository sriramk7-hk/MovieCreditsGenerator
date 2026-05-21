'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useSession, signOut } from '@/lib/auth-client';

const FEATURES = [
  { icon: '🧠', title: 'AI Ingestion', desc: 'Upload PDF or Excel. Gemini 1.5 Pro extracts departments, roles, and names into structured JSON.' },
  { icon: '⚡', title: 'Virtualized Editor', desc: 'Edit 10,000+ entries in real time. CSS variables update styles instantly — no rerenders.' },
  { icon: '🎬', title: 'Parallel Rendering', desc: 'BullMQ splits your credits into 60-second chunks rendered simultaneously across workers.' },
  { icon: '🎭', title: 'Director\'s Assistant', desc: 'Describe a genre or mood. The AI generates a matching template via function calling.' },
  { icon: '🚀', title: 'Multiple Deliverables', desc: 'Create 4K theatrical scrolls, Web split-screens, and Social Media kinetics from a single list.' },
];

export default function LandingPage() {
  const router = useRouter();
  const { data: session } = useSession();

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
          {session?.user && (
            <Badge variant="gold">{(session.user as any).plan === 'pro' ? 'Pro Plan' : 'Basic Plan'}</Badge>
          )}
          {session?.user ? (
            <>
              <Button variant="outline" onClick={() => router.push('/projects')} className="ml-4">
                Go to Workspace
              </Button>
              <Button
                variant="outline"
                onClick={() => signOut().then(() => router.push('/sign-in'))}
                style={{ marginLeft: 4 }}
              >
                Sign Out
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={() => router.push('/sign-in')}>
                Sign In
              </Button>
              <Button
                onClick={() => router.push('/sign-up')}
                style={{ background: 'linear-gradient(135deg, var(--gold-40), var(--gold-30))', color: 'var(--bg-canvas)', fontWeight: 600 }}
              >
                Get Started
              </Button>
            </>
          )}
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
            movie credits across multiple formats — automatically.
          </p>
          <Button 
            onClick={() => router.push('/projects')}
            style={{
              background: 'linear-gradient(135deg, var(--gold-40), var(--gold-30))',
              color: 'var(--bg-canvas)',
              fontSize: 18,
              padding: '0 32px',
              height: 56,
              borderRadius: 'var(--r-lg)',
              fontWeight: 600,
              boxShadow: '0 8px 24px rgba(201,168,76,0.2)'
            }}>
            Open Project Manager
          </Button>
        </section>

        {/* Features */}
        <section style={{ marginBottom: 80, marginTop: 40 }}>
          <h2 style={{ fontSize: 24, textAlign: 'center', color: 'var(--text-primary)', marginBottom: 40 }}>
            Built for Scale and Precision
          </h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 24 }}>
            {FEATURES.map((f) => (
              <div key={f.title} style={{
                background: 'var(--bg-card)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--r-lg)',
                padding: 32,
                overflow: 'hidden',
                boxShadow: 'var(--shadow-md)',
              }}>
                <div style={{ fontSize: 32, marginBottom: 16 }}>{f.icon}</div>
                <p style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 12 }}>{f.title}</p>
                <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{f.desc}</p>
              </div>
            ))}
          </div>
        </section>

      </div>
    </main>
  );
}
