import type { StyleOverride } from '../types/project.types';
import { fontWeightToNumber } from './resolveOverride';

/**
 * Build CSS properties for advanced text effects from a StyleOverride.
 * Used by both the Remotion render engine and the browser preview so effects
 * are visually identical between preview and final export.
 *
 * Spread the result AFTER base styles so gradient/stroke can override `color`.
 */

interface meta {
  projectTextColor?: String
}

export function buildTextEffectStyle(config: StyleOverride, meta?: meta): Record<string, any> {
  const styles: Record<string, any> = {};
  const shadows: string[] = [];

  // --- 1. Base Typography Styles ---
  if (config.fontFamily) styles.fontFamily = config.fontFamily;
  if (config.fontSize) styles.fontSize = `${config.fontSize}px`;
  if (config.fontWeight) styles.fontWeight = fontWeightToNumber(config.fontWeight);
  if (config.fontStyle) styles.fontStyle = config.fontStyle;
  if (config.letterSpacing !== undefined) styles.letterSpacing = `${config.letterSpacing}px`;
  if (config.textTransform) styles.textTransform = config.textTransform;
  if (config.textAlign) styles.textAlign = config.textAlign;
  
  if (config.color) {
    styles.color = config.color 
  } else if (meta?.projectTextColor) {
    styles.color = meta?.projectTextColor
  } else {
    styles.color = "#ccc"
  };

  // --- 2. Text Decoration (Underline/Strike) ---
  if (config.textDecoration && config.textDecoration !== 'none') {
    styles.textDecoration = config.textDecoration;
    if (config.textDecorationStyle) styles.textDecorationStyle = config.textDecorationStyle;
    if (config.textDecorationColor) styles.textDecorationColor = config.textDecorationColor;
    if (config.textDecorationThickness) styles.textDecorationThickness = `${config.textDecorationThickness}px`;
    if (config.underlineOffset) styles.textUnderlineOffset = `${config.underlineOffset}px`;
  }

  // --- 3. Drop Shadow ---
  if (config.textShadowBlur !== undefined || config.textShadowOffsetX !== undefined) {
    const x = config.textShadowOffsetX ?? 0;
    const y = config.textShadowOffsetY ?? 0;
    const blur = config.textShadowBlur ?? 4;
    const color = config.textShadowColor ?? 'rgba(0,0,0,0.7)';
    shadows.push(`${x}px ${y}px ${blur}px ${color}`);
  }

  // --- 4. Glow (Cinematic Highlighting) ---
  if (config.glowColor || config.isHighlighted) {
    const c = config.glowColor ?? '#ffffff';
    const size = config.glowSize ?? 8;
    const layers = Math.min(config.glowLayers ?? 1, 4);
    for (let i = 0; i < layers; i++) {
      shadows.push(`0 0 ${size}px ${c}`);
    }
  }

  if (shadows.length) styles.textShadow = shadows.join(', ');

  // --- 5. Webkit Stroke (Outline) ---
  if (config.strokeWidth) {
    styles.WebkitTextStroke = `${config.strokeWidth}px ${config.strokeColor ?? '#000000'}`;
    // paintOrder ensures the stroke is behind the fill so the text stays legible
    styles.paintOrder = 'stroke fill';
  }

  // --- 6. Gradient Text (Supersedes base color) ---
  if (config.gradientColors && config.gradientColors.length >= 2) {
    const angle = config.gradientAngle ?? 90;
    styles.background = `linear-gradient(${angle}deg, ${config.gradientColors.join(', ')})`;
    styles.WebkitBackgroundClip = 'text';
    styles.backgroundClip = 'text';
    styles.WebkitTextFillColor = 'transparent';
    styles.color = 'transparent'; // Fallback for older browsers
  }

  return styles;
}