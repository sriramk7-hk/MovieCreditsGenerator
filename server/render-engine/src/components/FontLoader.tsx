import React from 'react';
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadCinzel } from "@remotion/google-fonts/Cinzel";
import { loadFont as loadEBGaramond } from "@remotion/google-fonts/EBGaramond";
import { loadFont as loadCormorantGaramond } from "@remotion/google-fonts/CormorantGaramond";
import { loadFont as loadUrbanist } from "@remotion/google-fonts/Urbanist";
import { loadFont as loadCreepster } from "@remotion/google-fonts/Creepster";
import { loadFont as loadBangers } from "@remotion/google-fonts/Bangers";
import { loadFont as loadMonoton } from "@remotion/google-fonts/Monoton";
import { loadFont as loadRighteous } from "@remotion/google-fonts/Righteous";
import { loadFont as loadLobster } from "@remotion/google-fonts/Lobster";
import { loadFont as loadPacifico } from "@remotion/google-fonts/Pacifico";
import { loadFont as loadAbrilFatface } from "@remotion/google-fonts/AbrilFatface";
import { loadFont as loadPlayfairDisplay } from "@remotion/google-fonts/PlayfairDisplay";
import { loadFont as loadNotoSansTamil } from "@remotion/google-fonts/NotoSansTamil";
import { loadFont as loadNotoSansTelugu } from "@remotion/google-fonts/NotoSansTelugu";
import { loadFont as loadNotoSansDevanagari } from "@remotion/google-fonts/NotoSansDevanagari";
import { loadFont as loadNotoSansJP } from "@remotion/google-fonts/NotoSansJP";
import { loadFont as loadNotoSansKR } from "@remotion/google-fonts/NotoSansKR";
import { loadFont as loadNotoSansSC } from "@remotion/google-fonts/NotoSansSC";
import { loadFont as loadNotoSansArabic } from "@remotion/google-fonts/NotoSansArabic";
import type { ScriptLanguage } from "@shared/types/template.types";

// Mapping display names to the actual loader functions.
// The `as any` cast avoids TS strict complaints about @remotion/google-fonts'
// generic Variants signature (each loader narrows `style` differently) — the
// underlying calls are still guarded by try/catch below.
const FONT_LOADERS: Record<string, (style?: string, options?: any) => { fontFamily: string }> = {
  'Inter': loadInter as any,
  'Cinzel': loadCinzel as any,
  'EB Garamond': loadEBGaramond as any,
  'Cormorant Garamond': loadCormorantGaramond as any,
  'Urbanist': loadUrbanist as any,
  'Creepster': loadCreepster as any,
  'Bangers': loadBangers as any,
  'Monoton': loadMonoton as any,
  'Righteous': loadRighteous as any,
  'Lobster': loadLobster as any,
  'Pacifico': loadPacifico as any,
  'Abril Fatface': loadAbrilFatface as any,
  'Playfair Display': loadPlayfairDisplay as any,
  'Noto Sans Tamil': loadNotoSansTamil as any,
  'Noto Sans Telugu': loadNotoSansTelugu as any,
  'Noto Sans Devanagari': loadNotoSansDevanagari as any,
  'Noto Sans JP': loadNotoSansJP as any,
  'Noto Sans KR': loadNotoSansKR as any,
  'Noto Sans SC': loadNotoSansSC as any,
  'Noto Sans Arabic': loadNotoSansArabic as any,
};

// Script code → Noto family name (aligned with HeroMultiscriptRow's SCRIPT_FONT_FAMILY).
const SCRIPT_TO_FONT: Record<ScriptLanguage, string> = {
  ta: 'Noto Sans Tamil',
  te: 'Noto Sans Telugu',
  hi: 'Noto Sans Devanagari',
  jp: 'Noto Sans JP',
  kr: 'Noto Sans KR',
  zh: 'Noto Sans SC',
  ar: 'Noto Sans Arabic',
};

// Standard weights to load for each font
const SUPPORTED_WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900] as const;

/**
 * Ensures all fonts used in the credits are loaded into the Remotion canvas.
 * `scripts` triggers lazy loading of Noto Sans families per language code —
 * only requested when a template opts in via `template.fonts.scriptFonts`
 * or when a manifest item carries `scriptLabels`.
 */
export const FontLoader: React.FC<{ fonts: string[]; scripts?: ScriptLanguage[] }> = ({ fonts, scripts }) => {
  const allFonts = new Set<string>(fonts);
  (scripts ?? []).forEach((code) => {
    const family = SCRIPT_TO_FONT[code];
    if (family) allFonts.add(family);
  });

  allFonts.forEach((fontName) => {
    const loader = (FONT_LOADERS[fontName] as any);
    if (loader) {
      // Load weights individually to avoid crashing if some weights are missing (e.g. Cinzel lacks 100)
      SUPPORTED_WEIGHTS.forEach((weight) => {
        try {
          loader('normal', { weights: [weight] });
        } catch (e) {
          // Weight not supported for this font, ignore
        }

        try {
          loader('italic', { weights: [weight] });
        } catch (e) {
          // Italic or weight not supported, ignore
        }
      });
    }
  });

  return null;
};

/**
 * Maps a font name from the dropdown to the actual fontFamily string.
 */
export function getFontFamily(fontName: string): string {
  if (!fontName) return 'inherit';

  const loader = FONT_LOADERS[fontName];
  if (loader) {
    // Calling the loader here is safe as it returns the same string each time
    return loader().fontFamily;
  }

  // Fallback for system fonts
  const systemFonts: Record<string, string> = {
    'Times New Roman': '"Times New Roman", serif',
    'Georgia': 'Georgia, serif',
    'Helvetica': '"Helvetica Neue", Helvetica, Arial, sans-serif',
    'Arial': 'Arial, sans-serif',
  };

  return systemFonts[fontName] || (fontName.includes(' ') ? `'${fontName}'` : fontName);
}
