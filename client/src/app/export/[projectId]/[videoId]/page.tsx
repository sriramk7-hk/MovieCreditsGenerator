'use client';

import React, { useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { api } from '../../../../lib/api';
import { useRenderJob } from '../../../../hooks/useRenderJob';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';

const CODEC_OPTIONS = [
  { value: 'h264', label: 'H.264', desc: 'Web delivery, smaller file size', plan: 'basic' as const },
  { value: 'h265', label: 'H.265 / HEVC', desc: 'Better compression, wider support', plan: 'basic' as const },
  { value: 'prores422', label: 'ProRes 422', desc: 'Cinema quality, editing ready', plan: 'pro' as const },
  { value: 'prores4444', label: 'ProRes 4444', desc: 'With alpha channel for compositing', plan: 'pro' as const },
];

const RESOLUTION_OPTIONS = [
  { label: '1080p HD', width: 1920, height: 1080, plan: 'basic' as const },
  { label: '4K UHD', width: 3840, height: 2160, plan: 'pro' as const },
];

export default function ExportPage() {
  const params = useParams();
  const router = useRouter();
  const projectId = params.projectId as string;
  const videoId = params.videoId as string;

  const [codec, setCodec] = useState('h264');
  const [outputFormat, setOutputFormat] = useState<'mp4' | 'mov'>('mp4');
  const [resolution, setResolution] = useState({ width: 1920, height: 1080 });
  const [audioDuration, setAudioDuration] = useState<number | undefined>();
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
        audioDuration,
      });
      setJobId(result.jobId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to start render');
    } finally {
      setIsStarting(false);
    }
  };

  const isRendering = renderJob.status === 'active' || renderJob.status === 'waiting' || isStarting;
  const isComplete = renderJob.status === 'completed';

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
        <span style={{ marginLeft: 'auto' }}><Badge variant="gold">Pro Plan</Badge></span>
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
                  href={`http://localhost:5000${renderJob.outputUrl}`}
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
                {(['mp4', 'mov'] as const).map((f) => (
                  <label key={f} style={{
                    flex: 1, padding: '14px 18px',
                    borderRadius: 'var(--r-md)',
                    border: `1px solid ${outputFormat === f ? 'var(--gold-30)' : 'var(--border-default)'}`,
                    background: outputFormat === f ? 'var(--gold-glow)' : 'var(--bg-elevated)',
                    cursor: 'pointer',
                    display: 'flex', gap: 12, alignItems: 'center',
                    transition: 'all 120ms cubic-bezier(0.4, 0, 0.2, 1)',
                  }}>
                    <input type="radio" name="format" value={f} checked={outputFormat === f} onChange={() => setOutputFormat(f)} style={{ accentColor: 'var(--gold-30)' }} />
                    <div>
                      <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>.{f.toUpperCase()}</p>
                      <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>{f === 'mp4' ? 'Web & broadcast' : 'Cinema & post'}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Codec */}
            <div style={{ marginBottom: 28 }}>
              <p className="section-label" style={{ marginBottom: 14 }}>Codec</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {CODEC_OPTIONS.map((opt) => (
                  <label key={opt.value} style={{
                    padding: '14px 18px',
                    borderRadius: 'var(--r-md)',
                    border: `1px solid ${codec === opt.value ? 'var(--gold-30)' : 'var(--border-default)'}`,
                    background: codec === opt.value ? 'var(--gold-glow)' : 'var(--bg-elevated)',
                    cursor: 'pointer',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    transition: 'all 120ms cubic-bezier(0.4, 0, 0.2, 1)',
                  }}>
                    <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
                      <input type="radio" name="codec" value={opt.value} checked={codec === opt.value} onChange={() => setCodec(opt.value)} style={{ accentColor: 'var(--gold-30)' }} />
                      <div>
                        <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{opt.label}</p>
                        <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>{opt.desc}</p>
                      </div>
                    </div>
                    {opt.plan === 'pro' && <Badge variant="gold" className="text-[9px]">Pro</Badge>}
                  </label>
                ))}
              </div>
            </div>

            {/* Audio Duration */}
            <div style={{ marginBottom: 28 }}>
              <p className="section-label" style={{ marginBottom: 14 }}>Audio Duration (optional)</p>
              <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <Input
                  id="audio-duration-input"
                  type="number"
                  placeholder="e.g. 120"
                  min={10}
                  value={audioDuration ?? ''}
                  onChange={(e) => setAudioDuration(e.target.value ? Number(e.target.value) : undefined)}
                  style={{ maxWidth: 180, background: 'var(--bg-elevated)', borderColor: 'var(--border-default)', color: 'var(--text-primary)' }}
                />
                <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>seconds</span>
              </div>
              <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 8 }}>
                If set, the AI layout engine auto-adjusts scroll speed and column count to fit the audio.
              </p>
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
    </div>
  );
}
