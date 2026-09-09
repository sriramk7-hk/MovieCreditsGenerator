'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { sendGAEvent } from '@next/third-parties/google';
import Link from 'next/link';
import { api } from '../../../../lib/api';
import { useSession } from '@/lib/auth-client';
import { useRenderJob } from '../../../../hooks/useRenderJob';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';

const PLAN_RANK: Record<string, number> = { free: 0, basic: 1, pro: 2 };
const canUse = (userPlan: string, required: string) =>
  (PLAN_RANK[userPlan] ?? 0) >= (PLAN_RANK[required] ?? 0);

const PLAN_LABEL: Record<string, string> = { basic: 'Basic', pro: 'Pro' };

const CODEC_OPTIONS = [
  { value: 'h264',     label: 'H.264',         desc: 'Web delivery, smaller file size',          plan: 'free'  as const },
  { value: 'h265',     label: 'H.265 / HEVC',  desc: 'Better compression, wider support',        plan: 'basic' as const },
  { value: 'prores422',  label: 'ProRes 422',   desc: 'Cinema quality, editing ready',            plan: 'pro'   as const },
  { value: 'prores4444', label: 'ProRes 4444',  desc: 'With alpha channel for compositing',       plan: 'pro'   as const },
];

const RESOLUTION_OPTIONS = [
  { key: '1080p',  label: '1080p',  sublabel: 'Full HD',       dim: '1920 × 1080', scale: 1,    plan: 'free'  as const },
  { key: '2k',     label: '2K',     sublabel: 'Quad HD',        dim: '2560 × 1440', scale: 4/3,  plan: 'basic' as const },
  { key: '4k',     label: '4K',     sublabel: 'Ultra HD',       dim: '3840 × 2160', scale: 2,    plan: 'pro'   as const },
  { key: '8k',     label: '8K',     sublabel: 'Full Ultra HD',  dim: '7680 × 4320', scale: 4,    plan: 'pro'   as const },
] as const;

export default function ExportPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.projectId as string;
  const videoId = params.videoId as string;

  const { data: session } = useSession();
  // better-auth's useSession reads a cached snapshot on first client render but
  // returns null during SSR. Reading `session.user.plan` directly causes a
  // hydration mismatch on the plan-gated codec/resolution inputs (SSR renders
  // them enabled/disabled based on 'free', client renders based on the real
  // plan). Gate behind `mounted` so both first renders agree, then re-render
  // once the effect fires.
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const userPlan: string = mounted ? ((session?.user as any)?.plan ?? 'free') : 'free';

  const [codec, setCodec] = useState('h264');
  const [outputFormat, setOutputFormat] = useState<'mp4' | 'mov'>('mp4');
  // ProRes must be muxed into .mov (Remotion defaults its audio codec to pcm-16
  // which .mp4 can't carry). Whenever the user picks a ProRes codec, snap the
  // container to .mov; the .mp4 radio below is disabled while ProRes is active.
  const isProres = codec === 'prores422' || codec === 'prores4444';
  useEffect(() => {
    if (isProres && outputFormat !== 'mov') setOutputFormat('mov');
  }, [isProres, outputFormat]);
  const [selectedResolution, setSelectedResolution] = useState<typeof RESOLUTION_OPTIONS[number]>(RESOLUTION_OPTIONS[0]);
  const [audioDuration] = useState<number | undefined>();
  const [jobId, setJobId] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const renderJob = useRenderJob(jobId);

  const startRender = async () => {
    setIsStarting(true);
    setError(null);
    try {
      const result = await api.render.start({
        projectId,
        videoId,
        outputFormat,
        codec,
        resolution: { width: Math.round(1920 * selectedResolution.scale), height: Math.round(1080 * selectedResolution.scale) },
        audioDuration,
      });
      setJobId(result.jobId);
      sendGAEvent({ event: 'video_render_started', codec, resolution: selectedResolution.key, output_format: outputFormat });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start render');
    } finally {
      setIsStarting(false);
    }
  };

  const isQueuing = isStarting || (jobId !== null && !['active', 'completed', 'failed'].includes(renderJob.status));
  const isRendering = renderJob.status === 'active' || renderJob.status === 'waiting' || isStarting;
  const isComplete = renderJob.status === 'completed';

  const trackedComplete = useRef(false);
  useEffect(() => {
    if (isComplete && !trackedComplete.current) {
      trackedComplete.current = true;
      sendGAEvent({ event: 'video_render_completed', codec, resolution: selectedResolution.key });
    }
  }, [isComplete, codec, selectedResolution.key]);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-canvas)' }}>
      {/* Ambient glow */}
      <div style={{
        position: 'fixed', bottom: -200, right: -200,
        width: 600, height: 600,
        background: 'radial-gradient(ellipse, rgba(201,168,76,0.04) 0%, transparent 70%)',
        pointerEvents: 'none',
      }} />

      {/* Nav */}
      <nav style={{
        height: 56, display: 'flex', alignItems: 'center', padding: '0 32px', gap: 16,
        borderBottom: '1px solid var(--border-subtle)',
        background: 'var(--bg-overlay)', backdropFilter: 'blur(20px)',
        position: 'sticky', top: 0, zIndex: 30,
      }}>
        <Link href={`/editor/${projectId}/${videoId}`} style={{ color: 'var(--text-muted)', fontSize: 13, display: 'flex', gap: 6, alignItems: 'center' }}>
          ← <span>Back to Editor</span>
        </Link>
        <div style={{ width: 1, height: 20, background: 'var(--border-subtle)' }} />
        <span style={{ fontSize: 15, color: 'var(--text-primary)' }}>Export Credits</span>
      </nav>

      <div style={{ maxWidth: 640, margin: '0 auto', padding: '48px 24px' }}>
        <h1 style={{ fontSize: 28, color: 'var(--text-primary)', marginBottom: 8 }}>
          Render &amp; Export
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 40 }}>
          Configure your output settings. BullMQ will distribute the rendering across workers.
        </p>

        {/* Rendering Progress */}
        {(isRendering || isComplete || renderJob.status === 'failed') && (
          <div style={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--r-lg)',
            padding: 32,
            textAlign: 'center', marginBottom: 24
          }}>
            <div style={{ fontSize: 48, marginBottom: 20 }}>
              {isComplete ? '✅' : renderJob.status === 'failed' ? '❌' : '🎬'}
            </div>
            <h2 style={{ fontFamily: 'Cinzel, serif', fontSize: 22, color: 'var(--text-primary)', marginBottom: 12 }}>
              {isComplete ? 'Render Complete!' : renderJob.status === 'failed' ? 'Render Failed' : 'Rendering...'}
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 24 }}>{renderJob.message || 'Processing chunks via BullMQ workers...'}</p>

            {isRendering && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Job: {jobId}</span>
                  <span style={{ fontSize: 12, color: 'var(--gold-20)', fontWeight: 600 }}>{renderJob.progress}%</span>
                </div>
                <div style={{ marginBottom: 24 }}>
                  <Progress value={renderJob.progress} className="[&_[data-slot=progress-track]]:bg-[var(--bg-elevated)] [&_[data-slot=progress-indicator]]:bg-gradient-to-r [&_[data-slot=progress-indicator]]:from-gold-40 [&_[data-slot=progress-indicator]]:to-gold-20" />
                </div>
              </>
            )}

            {isComplete && renderJob.outputUrl && (
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
                <a
                  id="download-output-btn"
                  href={`${renderJob.outputUrl}`}
                  download
                >
                  <Button variant="gold" size="lg">
                    ⬇ Download .{outputFormat.toUpperCase()}
                  </Button>
                </a>
                <Button variant="secondary" size="lg" onClick={() => router.push('/projects')}>
                  My Projects
                </Button>
              </div>
            )}

            {renderJob.status === 'failed' && (
              <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
                <Button variant="destructive" onClick={() => { setJobId(null); }}>Try Again</Button>
                <Button variant="ghost" onClick={() => router.push(`/editor/${projectId}/${videoId}`)}>Back to Editor</Button>
              </div>
            )}
          </div>
        )}

        {!isRendering && !isComplete && (
          <>
            {/* Output Format */}
            <div style={{ marginBottom: 28 }}>
              <p className="section-label" style={{ marginBottom: 14 }}>Output Container</p>
              <div style={{ display: 'flex', gap: 12 }}>
                {(['mp4', 'mov'] as const).map((f) => {
                  const locked = f === 'mp4' && isProres;
                  return (
                    <label key={f} style={{
                      flex: 1, padding: '14px 18px',
                      borderRadius: 'var(--r-md)',
                      border: `1px solid ${outputFormat === f ? 'var(--gold-30)' : 'var(--border-default)'}`,
                      background: outputFormat === f ? 'var(--gold-glow)' : 'var(--bg-elevated)',
                      cursor: locked ? 'not-allowed' : 'pointer',
                      opacity: locked ? 0.45 : 1,
                      pointerEvents: locked ? 'none' : 'auto',
                      display: 'flex', gap: 12, alignItems: 'center',
                      transition: 'all 120ms cubic-bezier(0.4, 0, 0.2, 1)',
                    }}>
                      <input
                        type="radio" name="format" value={f}
                        checked={outputFormat === f}
                        disabled={locked}
                        onChange={() => !locked && setOutputFormat(f)}
                        style={{ accentColor: 'var(--gold-30)' }}
                      />
                      <div>
                        <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>.{f.toUpperCase()}</p>
                        <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {locked ? 'ProRes requires .MOV' : f === 'mp4' ? 'Web & broadcast' : 'Cinema & post'}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Codec */}
            <div style={{ marginBottom: 28 }}>
              <p className="section-label" style={{ marginBottom: 14 }}>Codec</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {CODEC_OPTIONS.map((opt) => {
                  const locked = !canUse(userPlan, opt.plan);
                  const isSelected = codec === opt.value;
                  return (
                    <label key={opt.value} style={{
                      padding: '14px 18px',
                      borderRadius: 'var(--r-md)',
                      border: `1px solid ${isSelected ? 'var(--gold-30)' : 'var(--border-default)'}`,
                      background: isSelected ? 'var(--gold-glow)' : 'var(--bg-elevated)',
                      cursor: locked ? 'not-allowed' : 'pointer',
                      opacity: locked ? 0.45 : 1,
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      transition: 'all 120ms cubic-bezier(0.4, 0, 0.2, 1)',
                      pointerEvents: locked ? 'none' : 'auto',
                    }}>
                      <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                        <input
                          type="radio" name="codec" value={opt.value}
                          checked={isSelected}
                          disabled={locked}
                          onChange={() => !locked && setCodec(opt.value)}
                          style={{ accentColor: 'var(--gold-30)' }}
                        />
                        <div>
                          <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{opt.label}</p>
                          <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>{opt.desc}</p>
                        </div>
                      </div>
                      {opt.plan !== 'free' && (
                        <span style={{
                          fontSize: 9, fontWeight: 700, letterSpacing: '0.05em',
                          textTransform: 'uppercase',
                          color: opt.plan === 'pro' ? 'var(--gold-20)' : '#8B9EF0',
                          background: opt.plan === 'pro' ? 'rgba(201,168,76,0.12)' : 'rgba(110,130,232,0.12)',
                          padding: '3px 7px', borderRadius: 4,
                          display: 'flex', alignItems: 'center', gap: 4,
                        }}>
                          {locked && '🔒 '}{PLAN_LABEL[opt.plan]}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Resolution */}
            <div style={{ marginBottom: 28 }}>
              <p className="section-label" style={{ marginBottom: 6 }}>Resolution</p>
              <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>
                Rendered via Remotion <code style={{ fontSize: 11, background: 'var(--bg-elevated)', padding: '1px 5px', borderRadius: 4 }}>scale</code> — composition stays at 1080p, output upscales proportionally.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                {RESOLUTION_OPTIONS.map((r) => {
                  const locked = !canUse(userPlan, r.plan);
                  const isSelected = selectedResolution.key === r.key;
                  const planColor = r.plan === 'pro' ? 'var(--gold-30)' : r.plan === 'basic' ? '#6E82E8' : 'var(--text-muted)';
                  return (
                    <button
                      key={r.key}
                      type="button"
                      disabled={locked}
                      onClick={() => !locked && setSelectedResolution(r)}
                      style={{
                        padding: '16px 10px',
                        borderRadius: 'var(--r-md)',
                        border: `1.5px solid ${isSelected ? 'var(--gold-30)' : 'var(--border-default)'}`,
                        background: isSelected ? 'var(--gold-glow)' : 'var(--bg-elevated)',
                        cursor: locked ? 'not-allowed' : 'pointer',
                        opacity: locked ? 0.45 : 1,
                        textAlign: 'center',
                        transition: 'all 140ms cubic-bezier(0.4, 0, 0.2, 1)',
                        position: 'relative',
                        boxShadow: isSelected ? '0 0 0 1px var(--gold-40)' : 'none',
                      }}
                    >
                      {r.plan !== 'free' && (
                        <span style={{
                          position: 'absolute', top: 6, right: 6,
                          fontSize: 8, fontWeight: 700, letterSpacing: '0.04em',
                          color: planColor,
                          background: r.plan === 'pro' ? 'rgba(201,168,76,0.12)' : 'rgba(110,130,232,0.12)',
                          padding: '2px 5px', borderRadius: 4,
                          textTransform: 'uppercase',
                        }}>
                          {locked ? '🔒 ' : ''}{PLAN_LABEL[r.plan]}
                        </span>
                      )}
                      <p style={{
                        fontSize: 20, fontWeight: 800, fontFamily: 'Cinzel, serif',
                        color: isSelected ? 'var(--gold-20)' : 'var(--text-primary)',
                        marginBottom: 3, letterSpacing: '-0.01em',
                        transition: 'color 140ms',
                      }}>
                        {r.label}
                      </p>
                      <p style={{ fontSize: 10, color: 'var(--text-secondary)', marginBottom: 6, fontWeight: 500 }}>
                        {r.sublabel}
                      </p>
                      <p style={{ fontSize: 9, color: 'var(--text-muted)', letterSpacing: '0.02em', fontVariantNumeric: 'tabular-nums' }}>
                        {r.dim}
                      </p>
                      {r.scale > 1 && (
                        <p style={{ fontSize: 9, color: planColor, marginTop: 5, fontWeight: 600 }}>
                          {r.scale === 4/3 ? '1.33' : r.scale}× upscale
                        </p>
                      )}
                      {r.scale === 1 && (
                        <p style={{ fontSize: 9, color: 'var(--text-muted)', marginTop: 5 }}>
                          native
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <Alert variant="destructive" style={{ background: 'var(--error-bg)', border: '1px solid rgba(224,80,80,0.25)', borderRadius: 'var(--r-md)', marginBottom: 20 }}>
                <AlertDescription>⚠ {error}</AlertDescription>
              </Alert>
            )}

            <Button
              id="start-render-btn"
              variant="gold"
              size="lg"
              onClick={startRender}
              disabled={isStarting}
              style={{ width: '100%', justifyContent: 'center' }}
            >
              {isStarting ? '⏳ Starting render...' : '🎬 Start Render'}
            </Button>
          </>
        )}
      </div>
      {isQueuing && (
        <>
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
          <div style={{
            position: 'fixed', inset: 0, zIndex: 50,
            background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(8px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <div style={{
              background: 'var(--bg-card)', border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--r-lg)', padding: '48px 56px', textAlign: 'center',
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20,
            }}>
              <div style={{
                width: 48, height: 48, borderRadius: '50%',
                border: '2px solid var(--border-subtle)',
                borderTop: '2px solid var(--gold-30)',
                animation: 'spin 0.9s linear infinite',
              }} />
              <h2 style={{ fontFamily: 'Cinzel, serif', fontSize: 20, color: 'var(--text-primary)', margin: 0 }}>
                Queuing Render…
              </h2>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>
                Connecting to render workers
              </p>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
