import React, { useMemo, useRef, useEffect } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig, delayRender, continueRender } from 'remotion';
import type { AIHTMLConfig, ManifestItem } from '@shared/types/project.types';
import type { Department } from '@shared/types/credit.types';
import {
  serializeManifest,
  injectManifest,
  injectIntoHead,
  MANIFEST_ROOT_SAFETY_CSS,
  buildRenderFrameScript,
} from '@shared/utils/aiSceneHtml';

interface AIHtmlSequenceProps {
  htmlConfig?: AIHTMLConfig;
  renderManifest?: ManifestItem[];
  departments: Department[];
}

/**
 * Build the complete srcDoc for an AI HTML frame.
 *
 * Injections (all go into <head> so they run before body scripts):
 *   1. Safety CSS  — forces #manifest-root to always be visible in flow
 *   2. Frame globals — window.currentVideoFrame / window.videoFps so animation
 *      scripts read the correct position immediately on load
 *   3. Credit HTML — injected into the #manifest-root slot
 */
function buildSrcDoc(
  html: string,
  manifestHtml: string,
  frame: number,
  fps: number,
): string {
  const withManifest = injectManifest(html, manifestHtml);

  const headContent = [
    `<style>${MANIFEST_ROOT_SAFETY_CSS}</style>`,
    buildRenderFrameScript(frame, fps),
  ].join('\n');

  return injectIntoHead(withManifest, headContent);
}

export function AIHtmlSequence({ htmlConfig, renderManifest, departments }: AIHtmlSequenceProps) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const srcDoc = useMemo(() => {
    const html = htmlConfig?.html;
    if (!html) return null;
    const manifestHtml = serializeManifest(renderManifest ?? [], departments);
    return buildSrcDoc(html, manifestHtml, frame, fps);
  }, [htmlConfig, renderManifest, departments, frame, fps]);

  // Tell Remotion to wait for the iframe to finish loading before screenshotting.
  // srcDoc with no external resources loads near-synchronously in Chromium,
  // so this adds negligible overhead per frame.
  useEffect(() => {
    if (!srcDoc) return;

    const handle = delayRender('AI Scene iframe');
    let done = false;
    const resolve = () => { if (!done) { done = true; continueRender(handle); } };

    const iframe = iframeRef.current;
    if (!iframe) { resolve(); return; }
    iframe.addEventListener('load', resolve, { once: true });
    return () => { iframe.removeEventListener('load', resolve); resolve(); };
  }, [frame, srcDoc]);

  if (!srcDoc) {
    return (
      <AbsoluteFill style={{ background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ color: 'rgba(168,85,247,0.7)', fontFamily: 'serif', fontSize: 32, textAlign: 'center' }}>
          AI Scene<br />
          <span style={{ fontSize: 16, opacity: 0.5 }}>{htmlConfig?.prompt ?? 'No prompt yet'}</span>
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <iframe
        ref={iframeRef}
        srcDoc={srcDoc}
        style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
        sandbox="allow-scripts"
        title="AI Scene"
      />
    </AbsoluteFill>
  );
}
