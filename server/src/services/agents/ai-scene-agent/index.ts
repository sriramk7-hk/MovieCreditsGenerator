import { GoogleGenerativeAI } from '@google/generative-ai';
import type { SceneChatMessage } from '@shared/types/project.types';
import { AI_SCENE_SYSTEM_PROMPT } from './prompt';

export interface AISceneResult {
  html: string;
  tokensUsed: number;
}

export interface SceneContext {
  durationInSeconds: number;
  fps?: number;
  manifestSummary?: string;
  directorBrief?: string;
  referenceExamples?: { name: string; html: string }[];
  /** Current video palette/font overrides — helps AI match overall production aesthetic */
  styleContext?: string;
}

function ensureManifestRoot(html: string): string {
  if (html.includes('id="manifest-root"')) return html;
  if (html.includes('</body>')) {
    return html.replace('</body>', '<div id="manifest-root"></div>\n</body>');
  }
  return html + '\n<div id="manifest-root"></div>';
}

function getModel() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    throw new Error('GEMINI_API_KEY is not configured');
  }
  const genAI = new GoogleGenerativeAI(apiKey);
  const modelName = process.env.GEMINI_MODEL as string;
  return genAI.getGenerativeModel({
    model: modelName,
    systemInstruction: AI_SCENE_SYSTEM_PROMPT,
  });
}

function injectReferenceBlock(lines: string[], refs: { name: string; html: string }[]): void {
  if (!refs || refs.length === 0) return;
  lines.push('');
  lines.push('═══ REFERENCE EXAMPLES ═══');
  lines.push('Study these professionally crafted scenes. Adapt their CSS patterns and animation');
  lines.push('techniques to your scene — do NOT copy them verbatim.');
  refs.forEach((r) => {
    lines.push('');
    lines.push(`── ${r.name} ──`);
    lines.push(r.html);
    lines.push(`── end ${r.name} ──`);
  });
}

function buildUserMessage(userPrompt: string, ctx: SceneContext): string {
  const fps = ctx.fps ?? 30;
  const totalFrames = Math.round(ctx.durationInSeconds * fps);
  const lines: string[] = [];

  lines.push('═══ SEQUENCE CONTEXT ═══');
  lines.push(`Duration: ${ctx.durationInSeconds}s (${totalFrames} frames at ${fps} fps)`);
  lines.push(`Total seconds to fill: ${ctx.durationInSeconds} — animate across this full window.`);

  if (ctx.directorBrief) {
    lines.push('');
    lines.push('═══ DIRECTOR\'S BRIEF ═══');
    lines.push(ctx.directorBrief);
  }

  if (ctx.styleContext) {
    lines.push('');
    lines.push('═══ VIDEO STYLE CONTEXT ═══');
    lines.push('Match the overall production aesthetic where appropriate:');
    lines.push(ctx.styleContext);
  }

  if (ctx.manifestSummary) {
    lines.push('');
    lines.push('═══ CREDITS TO DISPLAY ═══');
    lines.push('These are the exact role/name items the engine will inject into #manifest-root.');
    lines.push('Use this to choose layout, sizing, and pacing:');
    lines.push(ctx.manifestSummary);
  }

  injectReferenceBlock(lines, ctx.referenceExamples ?? []);

  lines.push('');
  lines.push('═══ SCENE DESCRIPTION ═══');
  lines.push(userPrompt);

  lines.push('');
  lines.push(`Time ALL animations to the ${ctx.durationInSeconds}s duration (${totalFrames} frames).`);
  lines.push('Generate the complete HTML file now.');

  return lines.join('\n');
}

function validateHtml(html: string): string[] {
  const issues: string[] = [];
  const manifestMatches = (html.match(/id="manifest-root"/g) ?? []).length;
  if (manifestMatches === 0) issues.push('Missing #manifest-root element');
  if (manifestMatches > 1) issues.push('Multiple #manifest-root elements found');
  if (/manifest-root[^}]*display\s*:\s*none/i.test(html)) issues.push('#manifest-root has display:none');
  if (/manifest-root[^}]*visibility\s*:\s*hidden/i.test(html)) issues.push('#manifest-root has visibility:hidden');
  if (/src\s*=\s*["']https?:\/\//i.test(html)) issues.push('External resource URLs detected');
  return issues;
}

export async function generateAIHtmlScene(
  prompt: string,
  ctx: SceneContext,
): Promise<AISceneResult> {
  const model = getModel();
  const userMessage = buildUserMessage(prompt, ctx);

  const result = await model.generateContent(userMessage);
  const rawText = result.response.text().trim();
  const fenceMatch = rawText.match(/```(?:html)?\s*([\s\S]*?)```/);
  let rawHtml = fenceMatch ? fenceMatch[1].trim() : rawText;
  let html = ensureManifestRoot(rawHtml);
  let tokensUsed = result.response.usageMetadata?.totalTokenCount ?? 0;

  // Validate and retry once if issues found
  const issues = validateHtml(html);
  if (issues.length > 0) {
    const retryMessage = buildUserMessage(prompt, ctx)
      + `\n\nPREVIOUS ATTEMPT HAD ISSUES — fix these before generating:\n${issues.map(i => `• ${i}`).join('\n')}`;
    const retryResult = await model.generateContent(retryMessage);
    const retryRaw = retryResult.response.text().trim();
    const retryFence = retryRaw.match(/```(?:html)?\s*([\s\S]*?)```/);
    rawHtml = retryFence ? retryFence[1].trim() : retryRaw;
    html = ensureManifestRoot(rawHtml);
    tokensUsed += retryResult.response.usageMetadata?.totalTokenCount ?? 0;
  }

  return { html, tokensUsed };
}

export interface AISceneRefineResult {
  html: string;
  summary: string;
  tokensUsed: number;
}

function buildRefineMessage(
  message: string,
  currentHtml: string,
  history: SceneChatMessage[],
  ctx: SceneContext,
): string {
  const fps = ctx.fps ?? 30;
  const totalFrames = Math.round(ctx.durationInSeconds * fps);
  const lines: string[] = [];

  lines.push('═══ SEQUENCE CONTEXT ═══');
  lines.push(`Duration: ${ctx.durationInSeconds}s (${totalFrames} frames at ${fps} fps)`);

  if (ctx.directorBrief) {
    lines.push('');
    lines.push('═══ DIRECTOR\'S BRIEF ═══');
    lines.push(ctx.directorBrief);
  }

  if (ctx.styleContext) {
    lines.push('');
    lines.push('═══ VIDEO STYLE CONTEXT ═══');
    lines.push(ctx.styleContext);
  }

  if (ctx.manifestSummary) {
    lines.push('');
    lines.push('═══ CREDITS TO DISPLAY ═══');
    lines.push(ctx.manifestSummary);
  }

  lines.push('');
  lines.push('═══ CURRENT HTML ═══');
  lines.push(currentHtml);

  const pastUserMessages = history.filter((m) => m.role === 'user');
  if (pastUserMessages.length > 0) {
    lines.push('');
    lines.push('═══ REFINEMENT HISTORY ═══');
    pastUserMessages.forEach((m, i) => lines.push(`${i + 1}. ${m.text}`));
  }

  injectReferenceBlock(lines, ctx.referenceExamples ?? []);

  lines.push('');
  lines.push('═══ NEW REFINEMENT REQUEST ═══');
  lines.push(message);

  lines.push('');
  lines.push('Apply this refinement to the current HTML. Output ONLY in this exact format:');
  lines.push('<<<SCENE_HTML>>>');
  lines.push('[complete updated HTML file]');
  lines.push('<<<END_HTML>>>');
  lines.push('<<<SUMMARY>>>');
  lines.push('[one sentence describing what changed]');
  lines.push('<<<END_SUMMARY>>>');

  return lines.join('\n');
}

function parseRefinementResponse(rawText: string): { html: string; summary: string } {
  const htmlMatch = rawText.match(/<<<SCENE_HTML>>>([\s\S]*?)<<<END_HTML>>>/);
  const summaryMatch = rawText.match(/<<<SUMMARY>>>([\s\S]*?)<<<END_SUMMARY>>>/);

  if (htmlMatch && summaryMatch) {
    return { html: htmlMatch[1].trim(), summary: summaryMatch[1].trim() };
  }

  // Fallback: strip fences and treat the whole response as HTML
  const fenceMatch = rawText.match(/```(?:html)?\s*([\s\S]*?)```/);
  return {
    html: fenceMatch ? fenceMatch[1].trim() : rawText.trim(),
    summary: 'Scene updated.',
  };
}

export async function refineAIHtmlScene(
  message: string,
  currentHtml: string,
  history: SceneChatMessage[],
  ctx: SceneContext,
): Promise<AISceneRefineResult> {
  const model = getModel();
  const userMessage = buildRefineMessage(message, currentHtml, history, ctx);

  const result = await model.generateContent(userMessage);
  const rawText = result.response.text().trim();

  const { html: rawHtml, summary } = parseRefinementResponse(rawText);
  const html = ensureManifestRoot(rawHtml);
  const tokensUsed = result.response.usageMetadata?.totalTokenCount ?? 0;

  return { html, summary, tokensUsed };
}
