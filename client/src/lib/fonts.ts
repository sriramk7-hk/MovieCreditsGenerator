import {
  Inter,
  Cinzel,
  EB_Garamond,
  Cormorant_Garamond,
  Urbanist,
  Creepster,
  Bangers,
  Monoton,
  Righteous,
  Lobster,
  Pacifico,
  Abril_Fatface,
  Playfair_Display,
  JetBrains_Mono
} from 'next/font/google';

// Define fonts
export const inter = Inter({ subsets: ['latin'], display: 'swap', variable: '--font-inter' });
export const cinzel = Cinzel({ subsets: ['latin'], display: 'swap', variable: '--font-cinzel' });
export const ebGaramond = EB_Garamond({ subsets: ['latin'], display: 'swap', variable: '--font-eb-garamond' });
export const cormorantGaramond = Cormorant_Garamond({ subsets: ['latin'], display: 'swap', variable: '--font-cormorant-garamond' });
export const urbanist = Urbanist({ subsets: ['latin'], display: 'swap', variable: '--font-urbanist' });
export const jetbrainsMono = JetBrains_Mono({ subsets: ['latin'], display: 'swap', variable: '--font-jetbrains-mono' });

// Funky fonts
export const creepster = Creepster({ weight: '400', subsets: ['latin'], display: 'swap', variable: '--font-creepster' });
export const bangers = Bangers({ weight: '400', subsets: ['latin'], display: 'swap', variable: '--font-bangers' });
export const monoton = Monoton({ weight: '400', subsets: ['latin'], display: 'swap', variable: '--font-monoton' });
export const righteous = Righteous({ weight: '400', subsets: ['latin'], display: 'swap', variable: '--font-righteous' });
export const lobster = Lobster({ weight: '400', subsets: ['latin'], display: 'swap', variable: '--font-lobster' });
export const pacifico = Pacifico({ weight: '400', subsets: ['latin'], display: 'swap', variable: '--font-pacifico' });
export const abrilFatface = Abril_Fatface({ weight: '400', subsets: ['latin'], display: 'swap', variable: '--font-abril-fatface' });
export const playfairDisplay = Playfair_Display({ subsets: ['latin'], display: 'swap', variable: '--font-playfair-display' });

// Combined variables for layout.tsx
export const fontVariables = [
  inter.variable,
  cinzel.variable,
  ebGaramond.variable,
  cormorantGaramond.variable,
  urbanist.variable,
  jetbrainsMono.variable,
  creepster.variable,
  bangers.variable,
  monoton.variable,
  righteous.variable,
  lobster.variable,
  pacifico.variable,
  abrilFatface.variable,
  playfairDisplay.variable,
].join(' ');

/**
 * Mapping of friendly names to their CSS variable.
 * This acts as the source of truth for the UI and the Mapper.
 */
export const GOOGLE_FONT_MAP: Record<string, string> = {
  'Inter': 'var(--font-inter)',
  'Cinzel': 'var(--font-cinzel)',
  'EB Garamond': 'var(--font-eb-garamond)',
  'Cormorant Garamond': 'var(--font-cormorant-garamond)',
  'Urbanist': 'var(--font-urbanist)',
  'Creepster': 'var(--font-creepster)',
  'Bangers': 'var(--font-bangers)',
  'Monoton': 'var(--font-monoton)',
  'Righteous': 'var(--font-righteous)',
  'Lobster': 'var(--font-lobster)',
  'Pacifico': 'var(--font-pacifico)',
  'Abril Fatface': 'var(--font-abril-fatface)',
  'Playfair Display': 'var(--font-playfair-display)',
};

/**
 * System fonts list
 */
export const SYSTEM_FONTS: Record<string, string> = {
  'Times New Roman': '"Times New Roman", serif',
  'Georgia': 'Georgia, serif',
  'Garamond': 'Garamond, serif',
  'Palatino': '"Palatino Linotype", "Book Antiqua", Palatino, serif',
  'Baskerville': 'Baskerville, "Libre Baskerville", serif',
  'Helvetica': '"Helvetica Neue", Helvetica, Arial, sans-serif',
  'Arial': 'Arial, sans-serif',
  'Futura': 'Futura, "Trebuchet MS", Arial, sans-serif',
  'Gill Sans': '"Gill Sans", "Gill Sans MT", Calibri, sans-serif',
  'Trajan Pro': '"Trajan Pro", "Trajan", serif',
  'Copperplate': 'Copperplate, "Copperplate Gothic Light", serif',
};

// Export the full list of font names for the UI dropdown
export const ALL_FONT_NAMES = [
  ...Object.keys(SYSTEM_FONTS),
  ...Object.keys(GOOGLE_FONT_MAP),
];

/**
 * Maps a font name from the dropdown to a CSS variable or system font stack.
 */
export function getFontFamily(fontName: string): string {
  if (!fontName) return 'inherit';
  
  // Check Google Fonts first
  if (GOOGLE_FONT_MAP[fontName]) {
    return GOOGLE_FONT_MAP[fontName];
  }
  
  // Check System Fonts
  if (SYSTEM_FONTS[fontName]) {
    return SYSTEM_FONTS[fontName];
  }

  // Fallback for custom entries
  return fontName.includes(' ') ? `'${fontName}'` : fontName;
}
