// ============================================================
//  Shared Template Object Types
// ============================================================

export interface FontConfig {
  family: string;
  size: number;
  weight: 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900;
  style: 'normal' | 'italic';
  decoration?: 'none' | 'underline' | 'line-through';
  decorationStyle?: 'solid' | 'dashed' | 'dotted' | 'wavy' | 'double';
  decorationColor?: string;
  decorationThickness?: number;
  decorationOffset?: number;
  googleFontsUrl?: string;
  isValidated?: boolean;
}

export interface ColorPalette {
  background: string;
  entryName: string;
  characterName: string;
  roleTitle: string;
  departmentHeader: string;
  accent?: string;
}

export interface SpacingConfig {
  lineHeight: number;       // px between entries
  departmentGap: number;    // px before department header
  roleGap: number;          // px before role title
  entryGap: number;         // px between entries in same role
  titleEntryGap: number;    // px between role title and its entries block
  topPadding: number;       // px at start of credits (blank lead-in)
  bottomPadding: number;    // px at end of credits (blank trail-out)
}

export interface ImageStyleConfig {
  maxWidth?: number;       // percentage (1-100)
  maxHeight?: number;      // px
  borderRadius?: number;   // px
  opacity?: number;        // 0-1
  objectFit?: 'contain' | 'cover' | 'fill' | 'none';
  alignment?: 'left' | 'center' | 'right';
  marginTop?: number;      // px
  marginBottom?: number;   // px
}

export interface LayoutConfig {
  columns: 1 | 2 | 3;
  scrollSpeed: number;      // pixels per second
  fps: 30 | 60;
  layoutType?: 'scroll' | 'title-cards' | 'split-screen' | 'kinetic';
  animationType?: 'fade' | 'slide' | 'zoom';
  secondsPerCard?: number;
  splitPosition?: 'left' | 'right' | 'top' | 'bottom';
  splitRatio?: number; // 0.1 to 0.9, defines the visual side percentage
  characterPosition?: 'left' | 'right'; // whether character name is left or right of actor name
  roleTitlePosition?: 'top' | 'left';   // 'top' = title above entries; 'left' = title in its own left column
  roleTitleColumnWidth?: number;         // % width of left title column when roleTitlePosition='left', default 33
  resolution: {
    width: 1920 | 3840 | 7680;
    height: 1080 | 2160 | 4320;
  };
}

export interface TemplateObject {
  id: string;
  _id?: string;
  name: string;
  description?: string;
  genre?: string;           // 'thriller' | 'romance' | 'horror' | 'classic' | etc.
  fonts: {
    departmentHeader: FontConfig;
    roleTitle: FontConfig;
    entryName: FontConfig;
    characterName: FontConfig;
  };
  colors: ColorPalette;
  spacing: SpacingConfig;
  layout: LayoutConfig;
  imageStyle?: ImageStyleConfig;
  isBuiltIn: boolean;
  createdAt: string;
  updatedAt: string;
}

// ---- Calculated layout result from the Layout Engine ----
export interface LayoutResult {
  totalHeightPx: number;
  totalDurationSeconds: number;
  totalFrames: number;
  effectivePps: number;        // pixels per second
  columns: 1 | 2 | 3;
  autoSwitchedToMultiColumn: boolean;
  chunkCount: number;
  chunkDurationSeconds: number;
}

// ---- Default template preset ----
export const DEFAULT_TEMPLATE: Omit<TemplateObject, 'id' | 'createdAt' | 'updatedAt'> = {
  name: 'Classic Cinema',
  description: 'Traditional white-on-black cinema credits',
  genre: 'classic',
  isBuiltIn: true,
  fonts: {
    departmentHeader: { family: 'Times New Roman', size: 36, weight: 700, style: 'normal' },
    roleTitle: { family: 'Times New Roman', size: 28, weight: 400, style: 'italic' },
    entryName: { family: 'Times New Roman', size: 24, weight: 400, style: 'normal' },
    characterName: { family: 'Times New Roman', size: 24, weight: 400, style: 'italic' },
  },
  colors: {
    background: '#000000',
    entryName: '#FFFFFF',
    characterName: '#CCCCCC',
    roleTitle: '#CCCCCC',
    departmentHeader: '#FFD700',
  },
  spacing: {
    lineHeight: 48,
    departmentGap: 80,
    roleGap: 40,
    entryGap: 12,
    titleEntryGap: 16,
    topPadding: 0,
    bottomPadding: 1080,
  },
  layout: {
    columns: 1,
    scrollSpeed: 50,
    fps: 30,
    layoutType: 'scroll',
    splitPosition: 'right',
    splitRatio: 0.5,
    characterPosition: 'right',
    resolution: { width: 1920, height: 1080 },
  },
};
