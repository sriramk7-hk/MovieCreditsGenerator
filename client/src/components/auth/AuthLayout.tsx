'use client';

import React, { useState, useEffect } from 'react';

type AuthMode = 'sign-in' | 'sign-up' | 'forgot-password' | 'reset-password';

const BREADCRUMB_LABELS: Record<AuthMode, string> = {
  'sign-in': 'SIGN IN',
  'sign-up': 'SIGN UP',
  'forgot-password': 'FORGOT PASSWORD',
  'reset-password': 'RESET PASSWORD',
};

interface AuthLayoutProps {
  mode: AuthMode;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}

const SCROLL_CREDITS = [
  { role: '', name: 'Petra Simone' },
  { role: 'Director of Photography', name: 'Casey Wong, ASC' },
  { role: 'Original Score', name: 'Henning Drab' },
  { role: 'Production Designer', name: 'Rosalie Vex' },
  { role: 'Edited by', name: 'Theo Park' },
  { role: 'VFX Supervisor', name: 'Ena Beltran' },
  { role: 'Sound Designer', name: 'Mads Olufsen' },
];

const DEPARTMENTS = [
  {
    label: 'Cast',
    rows: [
      { role: 'Lead', name: 'Avia Mendoza' },
      { role: 'Lead', name: 'Jonas Liedl' },
      { role: 'Supporting', name: 'Petra Simone' },
    ],
  },
  {
    label: 'Music',
    rows: [
      { role: 'Composer', name: 'Henning Drab' },
      { role: 'Mix', name: 'Ada Cole' },
    ],
  },
  {
    label: 'VFX',
    rows: [
      { role: 'Supervisor', name: 'Ena Beltran' },
      { role: 'Lead', name: 'Tom Archer' },
      { role: 'Roto', name: 'Mads Olufsen' },
    ],
  },
];

const BROADCAST_PEOPLE = [
  { name: 'Avia Mendoza', role: 'Lead Actor' },
  { name: 'Casey Wong, ASC', role: 'Director of Photography' },
  { name: 'Henning Drab', role: 'Original Score' },
  { name: 'Rosalie Vex', role: 'Production Designer' },
];

export function AuthLayout({ mode, title, subtitle, children }: AuthLayoutProps) {
  const [deptIdx, setDeptIdx] = useState(0);
  const [deptVisible, setDeptVisible] = useState(true);

  const [broadcastIdx, setBroadcastIdx] = useState(0);
  const [broadcastVisible, setBroadcastVisible] = useState(false);

  useEffect(() => {
    // Initial broadcast entrance
    const initTimer = setTimeout(() => setBroadcastVisible(true), 400);

    // Department: fade out → swap → fade in every 3.5s
    const deptInterval = setInterval(() => {
      setDeptVisible(false);
      const swap = setTimeout(() => {
        setDeptIdx(i => (i + 1) % DEPARTMENTS.length);
        setDeptVisible(true);
      }, 450);
      return () => clearTimeout(swap);
    }, 3500);

    // Broadcast: slide out → swap → slide in every 4s
    const broadcastInterval = setInterval(() => {
      setBroadcastVisible(false);
      const swap = setTimeout(() => {
        setBroadcastIdx(i => (i + 1) % BROADCAST_PEOPLE.length);
        setBroadcastVisible(true);
      }, 550);
      return () => clearTimeout(swap);
    }, 4000);

    return () => {
      clearTimeout(initTimer);
      clearInterval(deptInterval);
      clearInterval(broadcastInterval);
    };
  }, []);

  const dept = DEPARTMENTS[deptIdx];
  const person = BROADCAST_PEOPLE[broadcastIdx];

  return (
    <main style={{
      display: 'flex',
      height: '100vh',
      background: '#0d0d0f',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Top-right breadcrumb */}
      <div style={{
        position: 'absolute',
        top: 24,
        right: 28,
        fontSize: 11,
        color: '#444',
        letterSpacing: '0.1em',
        display: 'flex',
        gap: 8,
        alignItems: 'center',
        zIndex: 10,
      }}>
        <span>AUTH</span>
        <span style={{ opacity: 0.5 }}>·</span>
        <span>{BREADCRUMB_LABELS[mode]}</span>
      </div>

      {/* Left panel */}
      <div style={{
        width: 440,
        flexShrink: 0,
        padding: '60px 56px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        overflowY: 'auto',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 36 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/assets/crewlist-logo.png"
            alt="CineQList"
            width={34}
            height={34}
            style={{ objectFit: 'contain' }}
          />
          <span style={{ fontSize: 17, letterSpacing: '0.01em' }}>
            <span style={{ color: '#ffffff', fontWeight: 500 }}>Crew</span>
            <span style={{ color: '#c9a227', fontStyle: 'italic', fontWeight: 500 }}>List</span>
          </span>
        </div>

        <div style={{ marginBottom: 28 }}>
          <h1 style={{ fontSize: 34, fontWeight: 700, color: '#ffffff', margin: '0 0 8px', lineHeight: 1.2 }}>
            {title}
          </h1>
          <p style={{ fontSize: 14, color: '#777', margin: 0 }}>{subtitle}</p>
        </div>

        {children}
      </div>

      {/* Right panel */}
      <div style={{
        flex: 1,
        padding: '56px 64px 40px',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}>
        {/* Tagline */}
        <div style={{ marginBottom: 28 }}>
          <p style={{
            fontSize: 11,
            letterSpacing: '0.18em',
            color: '#c9a227',
            textTransform: 'uppercase',
            margin: '0 0 14px',
            fontWeight: 500,
          }}>
            From Crew List to Closing Credits
          </p>
          <h2 style={{
            fontSize: 48,
            fontWeight: 700,
            color: '#ffffff',
            margin: 0,
            lineHeight: 1.12,
            letterSpacing: '-0.01em',
          }}>
            One spreadsheet in. A{' '}
            <em style={{ color: '#c9a227', fontStyle: 'italic' }}>finished credits
            <br />sequence</em>{' '}out.
          </h2>
        </div>

        {/* Preview cards */}
        <div style={{ display: 'flex', gap: 14, flex: 1, minHeight: 0 }}>

          {/* ── Scroll card: continuous cinematic crawl ── */}
          <div style={{
            flex: 1.1,
            minHeight: 0,
            background: '#111115',
            border: '1px solid rgba(255,255,255,0.07)',
            borderRadius: 16,
            padding: '18px 20px',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}>
            <PillLabel label="Scroll · cinematic crawl" />
            <div style={{
              flex: 1,
              minHeight: 0,
              overflow: 'hidden',
              position: 'relative',
              marginTop: 12,
              maskImage: 'linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)',
              WebkitMaskImage: 'linear-gradient(to bottom, transparent 0%, black 18%, black 82%, transparent 100%)',
            }}>
              {/* Credits doubled for seamless loop: animates from translateY(0) → translateY(-50%) */}
              <div style={{ animation: 'auth-scroll-up 22s linear infinite' }}>
                {[...SCROLL_CREDITS, ...SCROLL_CREDITS].map((item, i) => (
                  <div key={i} style={{ textAlign: 'center', padding: '10px 0' }}>
                    {item.role && (
                      <div style={{
                        fontSize: 11,
                        color: '#c9a227',
                        fontStyle: 'italic',
                        marginBottom: 3,
                        letterSpacing: '0.02em',
                      }}>
                        {item.role}
                      </div>
                    )}
                    <div style={{
                      fontSize: item.role ? 16 : 13,
                      color: item.role ? '#d0d0d0' : '#888',
                      fontFamily: 'Georgia, "Times New Roman", serif',
                      letterSpacing: '0.06em',
                    }}>
                      {item.name}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right column */}
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 14 }}>

            {/* ── Department cards: fade in/out between departments ── */}
            <div style={{
              flex: 1,
              background: '#111115',
              border: '1px solid rgba(255,255,255,0.07)',
              borderRadius: 16,
              padding: '18px 20px',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}>
              <PillLabel label="Cards · department blocks" />
              <div style={{
                background: '#18181f',
                borderRadius: 10,
                padding: '14px 16px',
                marginTop: 12,
                flex: 1,
                transition: 'opacity 0.45s ease',
                opacity: deptVisible ? 1 : 0,
              }}>
                <div style={{ fontSize: 9, color: '#555', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: 6 }}>
                  Department
                </div>
                <div style={{ fontSize: 20, color: '#c9a227', fontWeight: 700, marginBottom: 10 }}>
                  {dept.label}
                </div>
                {dept.rows.map((item, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, marginBottom: 7 }}>
                    <span style={{ color: '#555' }}>{item.role}</span>
                    <span style={{ color: '#ccc', fontWeight: 500 }}>{item.name}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Broadcast lower third: slide up on enter, slide down on exit ── */}
            <div style={{
              flex: 1,
              background: '#111115',
              border: '1px solid rgba(255,255,255,0.07)',
              borderRadius: 16,
              padding: '18px 20px',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}>
              <PillLabel label="Broadcast · lower third" />
              <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end' }}>
                <div style={{
                  paddingBottom: 4,
                  transition: 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.55s ease',
                  transform: broadcastVisible ? 'translateY(0)' : 'translateY(16px)',
                  opacity: broadcastVisible ? 1 : 0,
                }}>
                  <div style={{ width: 28, height: 3, background: '#06b6d4', borderRadius: 2, marginBottom: 8 }} />
                  <div style={{ fontSize: 20, color: '#ffffff', fontWeight: 700, letterSpacing: '0.01em' }}>
                    {person.name}
                  </div>
                  <div style={{ fontSize: 10, color: '#666', letterSpacing: '0.14em', textTransform: 'uppercase', marginTop: 3 }}>
                    {person.role}
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* Feature bar */}
        <div style={{ marginTop: 20, display: 'flex', gap: 28, alignItems: 'center' }}>
          {['24 built-in templates', 'Scroll, cards & broadcast styles', '1080p / 4K export'].map((feat, i) => (
            <span key={i} style={{ fontSize: 12, color: '#4a4a4a', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ color: '#c9a227', fontSize: 10 }}>✦</span>
              {feat}
            </span>
          ))}
        </div>
      </div>

      <style>{`
        @keyframes auth-scroll-up {
          0%   { transform: translateY(0); }
          100% { transform: translateY(-50%); }
        }
      `}</style>
    </main>
  );
}

function PillLabel({ label }: { label: string }) {
  return (
    <div style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      background: 'rgba(255,255,255,0.04)',
      border: '1px solid rgba(255,255,255,0.06)',
      borderRadius: 100,
      padding: '4px 12px',
      alignSelf: 'flex-start',
    }}>
      <div style={{ width: 6, height: 6, background: '#4ade80', borderRadius: '50%' }} />
      <span style={{ fontSize: 11, color: '#888', letterSpacing: '0.04em' }}>{label}</span>
    </div>
  );
}
