export interface ValidationResult {
  feasible: boolean;
  reason?: string;
  suggestion?: Record<string, any>;
}

/**
 * Pure-logic pre-execution check for each tool call.
 * Returns { feasible: false } with a human-readable reason and optional corrected params.
 * No model calls — runs synchronously before any DB mutation.
 */
export function validateToolCall(
  toolName: string,
  args: Record<string, any>,
): ValidationResult {
  if (toolName === 'apply_text_effect') {
    const { effectType, gradientColors, strokeWidth, glowSize, shadowBlur } = args;

    if (effectType === 'gradient' && (!gradientColors || gradientColors.length < 2))
      return { feasible: false, reason: 'Gradient requires at least 2 color stops in gradientColors.' };

    if (effectType === 'stroke' && strokeWidth > 8)
      return { feasible: false, reason: 'Stroke width > 8px obscures the text.', suggestion: { strokeWidth: 8 } };

    if (effectType === 'glow' && glowSize > 32)
      return { feasible: false, reason: 'Glow radius > 32px bleeds across adjacent lines.', suggestion: { glowSize: 32 } };

    if (effectType === 'shadow' && shadowBlur > 20)
      return { feasible: false, reason: 'Shadow blur > 20px is imperceptible in compressed video.', suggestion: { shadowBlur: 20 } };
  }

  if (toolName === 'add_free_element') {
    const { x, y, width = 200, height = 200 } = args;
    if (x < 0 || y < 0 || x + width > 1920 || y + height > 1080) {
      const cx = Math.min(Math.max(x, 0), 1920 - width);
      const cy = Math.min(Math.max(y, 0), 1080 - height);
      return {
        feasible: false,
        reason: `Element at (${x}, ${y}) extends outside the 1920×1080 canvas.`,
        suggestion: { x: cx, y: cy },
      };
    }
  }

  return { feasible: true };
}
