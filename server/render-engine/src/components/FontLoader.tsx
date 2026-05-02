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

// Mapping display names to the actual loader functions
const FONT_LOADERS: Record<string, (style?: string, options?: any) => { fontFamily: string }> = {
  'Inter': loadInter,
  'Cinzel': loadCinzel,
  'EB Garamond': loadEBGaramond,
  'Cormorant Garamond': loadCormorantGaramond,
  'Urbanist': loadUrbanist,
  'Creepster': loadCreepster,
  'Bangers': loadBangers,
  'Monoton': loadMonoton,
  'Righteous': loadRighteous,
  'Lobster': loadLobster,
  'Pacifico': loadPacifico,
  'Abril Fatface': loadAbrilFatface,
  'Playfair Display': loadPlayfairDisplay,
};

// Standard weights to load for each font
const SUPPORTED_WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900] as const;

/**
 * Ensures all fonts used in the credits are loaded into the Remotion canvas.
 */
export const FontLoader: React.FC<{ fonts: string[] }> = ({ fonts }) => {
  fonts.forEach((fontName) => {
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
