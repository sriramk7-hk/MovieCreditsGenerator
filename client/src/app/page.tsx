'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession, signOut } from '@/lib/auth-client';
import { api } from '@/lib/api';
import { PricingPlans } from '@/components/workspace/PricingPlans';

// ── Mobile hook ───────────────────────────────────────────────────────────────

function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < breakpoint);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, [breakpoint]);
  return isMobile;
}

// ── Nav ───────────────────────────────────────────────────────────────────────

function Nav() {
  const router = useRouter();
  const { data: session } = useSession();
  const isMobile = useIsMobile(600);

  return (
    <nav style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 50,
      height: 56,
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: isMobile ? '0 16px' : '0 32px',
      background: 'rgba(10,10,10,0.9)',
      backdropFilter: 'blur(16px)',
      borderBottom: '1px solid rgba(255,255,255,0.06)',
    }}>
      {/* Logo */}
      <button
        onClick={() => router.push('/')}
        style={{
          display: 'flex', alignItems: 'center', gap: 10,
          background: 'none', border: 'none', cursor: 'pointer', padding: 0,
        }}
      >
        <img src="/assets/crewlist-logo.png" alt="CineQList" style={{ width: 30, height: 30, objectFit: 'contain' }} />
        <span style={{ fontSize: 17, fontWeight: 600, color: '#fff', letterSpacing: '-0.01em' }}>
          CineQList
        </span>
      </button>

      {/* Right: Pricing + auth */}
      <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 6 : 10 }}>
        {/* Pricing link */}
        <button
          onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}
          style={{
            fontSize: 14, color: 'rgba(255,255,255,0.6)',
            background: 'none', border: 'none', cursor: 'pointer',
            padding: isMobile ? '0 8px' : '0 12px', height: 36,
            borderRadius: 7, transition: 'color 0.15s',
          }}
          onMouseEnter={(e) => { e.currentTarget.style.color = '#fff'; }}
          onMouseLeave={(e) => { e.currentTarget.style.color = 'rgba(255,255,255,0.6)'; }}
        >
          Pricing
        </button>

        {session?.user ? (
          <>
            {!isMobile && (
              <button
                onClick={() => signOut().then(() => router.push('/sign-in'))}
                style={{
                  fontSize: 13, padding: '0 14px', height: 34, borderRadius: 7,
                  background: 'transparent', border: '1px solid rgba(255,255,255,0.14)',
                  color: 'rgba(255,255,255,0.7)', cursor: 'pointer',
                }}
              >
                Sign Out
              </button>
            )}
            <button
              onClick={() => router.push('/projects')}
              style={{
                fontSize: 13, padding: '0 16px', height: 34, borderRadius: 7,
                background: 'linear-gradient(135deg, #C9A84C, #E0B84A)',
                color: '#000', fontWeight: 600, cursor: 'pointer', border: 'none',
              }}
            >
              Workspace
            </button>
          </>
        ) : (
          <>
            {!isMobile && (
              <button
                onClick={() => router.push('/sign-in')}
                style={{
                  fontSize: 13, padding: '0 14px', height: 34, borderRadius: 7,
                  background: 'transparent', border: '1px solid rgba(255,255,255,0.14)',
                  color: 'rgba(255,255,255,0.7)', cursor: 'pointer',
                }}
              >
                Sign In
              </button>
            )}
            <button
              onClick={() => router.push('/sign-up')}
              style={{
                fontSize: 13, padding: '0 16px', height: 34, borderRadius: 7,
                background: 'linear-gradient(135deg, #C9A84C, #E0B84A)',
                color: '#000', fontWeight: 600, cursor: 'pointer', border: 'none',
              }}
            >
              Get Started
            </button>
          </>
        )}
      </div>
    </nav>
  );
}

// ── Section 1: Classic ────────────────────────────────────────────────────────

const FEATURES = [
  { icon: '🧠', title: 'AI Ingestion', desc: 'Upload PDF or Excel. Gemini 1.5 Pro extracts departments, roles, and names into structured JSON.' },
  { icon: '⚡', title: 'Virtualized Editor', desc: 'Edit 10,000+ entries in real time. CSS variables update styles instantly — no rerenders.' },
  { icon: '🎬', title: 'Parallel Rendering', desc: 'BullMQ splits your credits into 60-second chunks rendered simultaneously across workers.' },
];

function ClassicSection({ onStart }: { onStart: () => void }) {
  return (
    <section style={{
      minHeight: '100vh',
      background: '#080808',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      padding: '80px 20px 100px',
      textAlign: 'center',
    }}>
      {/* Badge */}
      {/* <div style={{ marginBottom: 28 }}>
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: 8,
          fontSize: 11, fontWeight: 500, letterSpacing: '0.1em', textTransform: 'uppercase',
          color: '#C9A84C',
          border: '1px solid rgba(201,168,76,0.35)',
          borderRadius: 999, padding: '6px 16px',
        }}>
          ✦ Powered by Gemini 1.5 Pro · Remotion · BullMQ
        </span>
      </div> */}

      {/* Headline */}
      <h1 style={{
        fontSize: 'clamp(36px, 7vw, 80px)',
        fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.03em',
        color: '#fff', marginBottom: 4, maxWidth: 860, padding: '0 8px',
      }}>
        Cinema-Quality Credits,
      </h1>
      <h1 style={{
        fontSize: 'clamp(36px, 7vw, 80px)',
        fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.03em', fontStyle: 'italic',
        background: 'linear-gradient(90deg, #C9A84C, #E8C96A, #C9A84C)',
        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
        marginBottom: 28, maxWidth: 860, padding: '0 8px',
      }}>
        Produced in Minutes
      </h1>

      <p style={{
        fontSize: 'clamp(14px, 2vw, 17px)',
        color: 'rgba(255,255,255,0.5)',
        maxWidth: 500, margin: '0 auto 44px', lineHeight: 1.75,
        padding: '0 8px',
      }}>
        Upload your crew list. Our AI parses, lays out, and renders broadcast‑ready
        movie credits across multiple formats — automatically.
      </p>

      {/* CTAs */}
      <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 56, padding: '0 8px' }}>
        <button onClick={onStart} style={{
          fontSize: 'clamp(14px, 2vw, 16px)',
          padding: '0 24px', height: 50, borderRadius: 10,
          background: 'linear-gradient(135deg, #C9A84C, #E8C96A)',
          color: '#000', fontWeight: 700, cursor: 'pointer', border: 'none',
          boxShadow: '0 0 40px rgba(201,168,76,0.25)',
          whiteSpace: 'nowrap',
        }}>
          Open Project Manager →
        </button>
        <button style={{
          fontSize: 'clamp(14px, 2vw, 16px)',
          padding: '0 24px', height: 50, borderRadius: 10,
          background: 'transparent', border: '1px solid rgba(255,255,255,0.15)',
          color: 'rgba(255,255,255,0.8)', cursor: 'pointer',
          whiteSpace: 'nowrap',
        }}>
          ▶ Watch 90s demo
        </button>
      </div>

      {/* Social proof */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 'clamp(16px, 3vw, 40px)', flexWrap: 'wrap', marginBottom: 72, padding: '0 16px' }}>
        {['A24 Pipeline', 'Netflix Indie', 'Sundance 2026', 'Warner Post'].map((s) => (
          <span key={s} style={{
            fontSize: 11, fontWeight: 600, letterSpacing: '0.14em',
            color: 'rgba(255,255,255,0.2)', textTransform: 'uppercase',
          }}>
            {s}
          </span>
        ))}
      </div>

      {/* Features */}
      <div style={{ width: '100%', maxWidth: 900, padding: '0 4px' }}>
        <h2 style={{ fontSize: 'clamp(18px, 3vw, 22px)', fontWeight: 700, color: '#fff', marginBottom: 36 }}>
          Built for <span style={{ color: '#C9A84C' }}>Scale and Precision</span>
        </h2>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 240px), 1fr))',
          gap: 16,
        }}>
          {FEATURES.map((f) => (
            <div key={f.title} style={{
              background: '#111', border: '1px solid rgba(255,255,255,0.07)',
              borderRadius: 16, padding: 'clamp(20px, 3vw, 28px)', textAlign: 'left',
            }}>
              <div style={{ fontSize: 28, marginBottom: 12 }}>{f.icon}</div>
              <p style={{ fontSize: 15, fontWeight: 600, color: '#fff', marginBottom: 8 }}>{f.title}</p>
              <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)', lineHeight: 1.65 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Section 2: Editorial ──────────────────────────────────────────────────────

const CREDITS_LINES = [
  { role: 'Directed by', name: 'AVA TENNENBAUM' },
  { role: 'Written by', name: 'AVA TENNENBAUM & JONAS LIEDL' },
  { role: 'Produced by', name: 'MARIANNE OKAFOR' },
  { role: 'Director of Photography', name: 'CASEY WONG, ASC' },
  { role: 'Edited by', name: 'PETRA SIMONE' },
  { role: 'Music by', name: 'HENNING DRAB' },
  { role: 'Visual Effects', name: 'LARS KOWALSKI' },
  { role: 'Costume Design', name: 'SANA IBRAHIM' },
];

function EditorialSection({ onStart }: { onStart: () => void }) {
  const [playhead, setPlayhead] = useState(38);
  const isTablet = useIsMobile(1000);

  useEffect(() => {
    const t = setInterval(() => setPlayhead((p) => (p < 120 ? p + 1 : 38)), 1000);
    return () => clearInterval(t);
  }, []);

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <section style={{
      minHeight: '100vh',
      background: '#0c0c0c',
      borderTop: '1px solid rgba(255,255,255,0.05)',
      display: 'flex', flexDirection: 'column', justifyContent: 'center',
      padding: 'clamp(60px, 8vw, 100px) clamp(20px, 4vw, 48px)',
    }}>
      <div style={{ maxWidth: 1100, margin: '0 auto', width: '100%' }}>
        {/* Issue label */}
        <div style={{ marginBottom: 'clamp(24px, 4vw, 40px)' }}>
          <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)', letterSpacing: '0.12em', fontStyle: 'italic' }}>
            — Issue N°08 / May 2026
          </span>
        </div>

        {/* Responsive grid: side-by-side on desktop, stacked on mobile */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: isTablet ? '1fr' : '1fr 460px',
          gap: isTablet ? 48 : 64,
          alignItems: 'flex-start',
        }}>
          {/* Left — text content */}
          <div>
            <h2 style={{
              fontSize: 'clamp(36px, 5.5vw, 64px)',
              fontWeight: 700, lineHeight: 1.08, letterSpacing: '-0.02em',
              color: '#fff',
              fontFamily: 'Georgia, "Times New Roman", serif',
              marginBottom: 'clamp(20px, 3vw, 28px)',
            }}>
              The end credits<br />
              <em style={{ color: '#C9A84C', fontStyle: 'italic', fontWeight: 400 }}>deserve better</em><br />
              than a<br />
              spreadsheet.
            </h2>

            <p style={{
              fontSize: 'clamp(14px, 1.8vw, 15px)',
              color: 'rgba(255,255,255,0.45)',
              lineHeight: 1.8,
              maxWidth: 420,
              marginBottom: 'clamp(28px, 4vw, 40px)',
            }}>
              A purpose-built studio for the most overlooked sixty seconds of every film.
              Drag in a crew list. Tell the Director's Assistant your mood. Walk out with a render.
            </p>

            <div style={{
              display: 'flex', alignItems: 'center',
              gap: 20, flexWrap: 'wrap',
              marginBottom: 'clamp(40px, 6vw, 64px)',
            }}>
              <button onClick={onStart} style={{
                fontSize: 15, padding: '0 24px', height: 48, borderRadius: 8,
                background: 'linear-gradient(135deg, #C9A84C, #E0B84A)',
                color: '#000', fontWeight: 700, cursor: 'pointer', border: 'none',
                whiteSpace: 'nowrap',
              }}>
                Start a project
              </button>
              <span style={{
                fontSize: 14, color: 'rgba(255,255,255,0.35)',
                cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3,
              }}>
                or browse the template library
              </span>
            </div>

            {/* Stats */}
            <div style={{
              display: 'flex',
              gap: 'clamp(24px, 4vw, 48px)',
              borderTop: '1px solid rgba(255,255,255,0.07)',
              paddingTop: 32, flexWrap: 'wrap',
            }}>
              {[
                { val: '60,000+', label: 'Names parsed last month' },
                { val: '120s', label: 'Median render time' },
                { val: '4K · 1080 · 9:16', label: 'Every output format' },
              ].map((s) => (
                <div key={s.val}>
                  <div style={{
                    fontSize: 'clamp(16px, 2.5vw, 20px)',
                    fontWeight: 700, color: '#C9A84C',
                    marginBottom: 4, letterSpacing: '-0.02em',
                  }}>
                    {s.val}
                  </div>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)' }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Right — Credits preview panel (hidden on small mobile, shown on tablet+) */}
          {!isTablet || window?.innerWidth >= 640 ? (
            <div style={{
              background: '#0e0e0e',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 16, overflow: 'hidden', position: 'relative',
              ...(isTablet ? { maxWidth: 500, margin: '0 auto', width: '100%' } : {}),
            }}>
              <div style={{ position: 'absolute', top: 16, right: 16, zIndex: 10 }}>
                <span style={{
                  fontSize: 10, fontWeight: 700, letterSpacing: '0.1em',
                  color: '#C9A84C', background: 'rgba(201,168,76,0.12)',
                  border: '1px solid rgba(201,168,76,0.28)',
                  borderRadius: 6, padding: '4px 10px',
                }}>
                  LIVE PREVIEW
                </span>
              </div>

              <div style={{
                padding: 'clamp(36px, 5vw, 48px) clamp(20px, 4vw, 32px) 24px',
                background: '#080808',
                fontFamily: 'Georgia, serif', textAlign: 'center',
              }}>
                {CREDITS_LINES.map((line, i) => (
                  <div key={i} style={{ marginBottom: 'clamp(18px, 3vw, 28px)' }}>
                    <div style={{
                      fontSize: 11, color: 'rgba(255,255,255,0.3)',
                      fontStyle: 'italic', letterSpacing: '0.06em', marginBottom: 4,
                    }}>
                      {line.role}
                    </div>
                    <div style={{
                      fontSize: 'clamp(11px, 1.5vw, 14px)',
                      fontWeight: 600, color: 'rgba(255,255,255,0.8)', letterSpacing: '0.1em',
                    }}>
                      {line.name}
                    </div>
                  </div>
                ))}
              </div>

              {/* Playback bar */}
              <div style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '12px 18px',
                background: '#0c0c0c',
                borderTop: '1px solid rgba(255,255,255,0.06)',
              }}>
                <div style={{
                  width: 26, height: 26, borderRadius: '50%',
                  background: '#C9A84C',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 10, color: '#000', flexShrink: 0, cursor: 'pointer',
                }}>▶</div>
                <div style={{
                  flex: 1, height: 3, background: 'rgba(255,255,255,0.1)',
                  borderRadius: 2, position: 'relative',
                }}>
                  <div style={{
                    position: 'absolute', left: 0, top: 0, height: '100%',
                    width: `${(playhead / 120) * 100}%`,
                    background: '#C9A84C', borderRadius: 2, transition: 'width 1s linear',
                  }} />
                </div>
                <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', flexShrink: 0 }}>
                  {fmt(playhead)} / 2:00
                </span>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

// ── Section 3: Marquee Poster ─────────────────────────────────────────────────

const TICKER_TEXT = '★ PDF · XLSX · CSV  ★  ·  4K / 1080p / 9:16  ·  REMOTION + GEMINI 1.5  ·  FOLEY-READY EXPORTS  ·  ';

function MarqueeSection({ onStart }: { onStart: () => void }) {
  return (
    <section style={{
      minHeight: '100vh',
      background: '#090600',
      backgroundImage: 'radial-gradient(ellipse 65% 55% at 38% 42%, rgba(180,130,20,0.2) 0%, transparent 65%)',
      display: 'flex', flexDirection: 'column',
      position: 'relative', overflow: 'hidden',
      borderTop: '1px solid rgba(255,255,255,0.04)',
    }}>
      {/* Lens flare */}
      <div style={{
        position: 'absolute', top: '30%', left: '20%',
        width: 280, height: 3,
        background: 'linear-gradient(90deg, transparent, rgba(255,220,100,0.18), transparent)',
        transform: 'rotate(-10deg)', pointerEvents: 'none',
      }} />
      <div style={{
        position: 'absolute', top: '27%', left: '23%',
        width: 1, height: 1,
        boxShadow: '0 0 80px 40px rgba(220,180,60,0.12)',
        pointerEvents: 'none',
      }} />

      {/* Main content */}
      <div style={{
        flex: 1, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        textAlign: 'center',
        padding: 'clamp(60px, 8vw, 80px) clamp(20px, 5vw, 40px)',
      }}>
        {/* Badge */}
        <div style={{ marginBottom: 40 }}>
          <span style={{
            fontSize: 11, fontWeight: 600, letterSpacing: '0.16em', textTransform: 'uppercase',
            color: 'rgba(255,255,255,0.55)',
            border: '1px solid rgba(255,255,255,0.16)',
            borderRadius: 999, padding: '7px 20px',
          }}>
            Now Showing · In Your Browser
          </span>
        </div>

        {/* Headline */}
        <div style={{ lineHeight: 0.95, marginBottom: 40 }}>
          <div style={{
            fontSize: 'clamp(56px, 13vw, 148px)',
            fontWeight: 900, color: '#fff', letterSpacing: '-0.04em', lineHeight: 0.95,
          }}>
            Make the
          </div>
          <div style={{
            fontSize: 'clamp(56px, 13vw, 148px)',
            fontWeight: 700, fontStyle: 'italic',
            fontFamily: 'Georgia, "Times New Roman", serif',
            letterSpacing: '-0.02em', lineHeight: 1.0,
            background: 'linear-gradient(135deg, #C9A84C 0%, #E8C96A 50%, #B8860B 100%)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
          }}>
            final cut
          </div>
        </div>

        <p style={{
          fontSize: 'clamp(14px, 2vw, 17px)',
          color: 'rgba(255,255,255,0.5)',
          maxWidth: 440, lineHeight: 1.75, marginBottom: 48, padding: '0 8px',
        }}>
          End credits, opening titles, lower thirds. From spreadsheet to render in under two minutes.
        </p>

        <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button onClick={onStart} style={{
            fontSize: 'clamp(15px, 2vw, 17px)',
            padding: '0 clamp(24px, 4vw, 36px)', height: 56, borderRadius: 12,
            background: 'linear-gradient(135deg, #C9A84C, #E8C96A)',
            color: '#000', fontWeight: 700, cursor: 'pointer', border: 'none',
            boxShadow: '0 0 60px rgba(201,168,76,0.3)',
            display: 'flex', alignItems: 'center', gap: 10, whiteSpace: 'nowrap',
          }}>
            ▶ Roll Credits
          </button>
          <span style={{ fontSize: 14, color: 'rgba(255,255,255,0.3)' }}>
            No card, free 10 renders
          </span>
        </div>
      </div>

      {/* Ticker */}
      <div style={{
        borderTop: '1px solid rgba(255,255,255,0.06)',
        padding: '14px 0', overflow: 'hidden', whiteSpace: 'nowrap',
      }}>
        <div style={{
          display: 'inline-block',
          animation: 'marquee-ticker 28s linear infinite',
          fontSize: 11, fontWeight: 500, letterSpacing: '0.12em',
          color: 'rgba(255,255,255,0.22)',
        }}>
          {TICKER_TEXT}{TICKER_TEXT}{TICKER_TEXT}
        </div>
      </div>

      <style>{`
        @keyframes marquee-ticker {
          from { transform: translateX(0); }
          to   { transform: translateX(-33.333%); }
        }
      `}</style>
    </section>
  );
}

// ── Section 4: Pricing ───────────────────────────────────────────────────────

function PricingSection() {
  const router = useRouter();
  const { data: session } = useSession();
  const currentPlan = (session?.user as any)?.plan ?? 'free';

  async function handleSelectPlan(plan: 'basic' | 'pro') {
    if (!session?.user) {
      router.push('/sign-up');
      return;
    }
    const { url } = await api.billing.createCheckout(plan);
    window.location.href = url;
  }

  return (
    <section
      id="pricing"
      style={{
        background: '#080808',
        borderTop: '1px solid rgba(255,255,255,0.06)',
        padding: 'clamp(64px, 8vw, 100px) clamp(20px, 5vw, 48px)',
      }}
    >
      <div style={{ maxWidth: 900, margin: '0 auto' }}>
        <PricingPlans currentPlan={currentPlan} onSelectPlan={handleSelectPlan} />
      </div>
    </section>
  );
}

// ── Root ──────────────────────────────────────────────────────────────────────

export default function LandingPage() {
  const router = useRouter();
  const onStart = () => router.push('/projects');

  return (
    <>
      <Nav />
      <div style={{ paddingTop: 56 }}>
        <ClassicSection onStart={onStart} />
        <EditorialSection onStart={onStart} />
        <MarqueeSection onStart={onStart} />
        <PricingSection />
      </div>
    </>
  );
}
