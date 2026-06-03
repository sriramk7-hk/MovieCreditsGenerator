// ============================================================
//  Shared Template Object Types
// ============================================================

import { FontConfig } from "./project.types";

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
  layoutType?: 'scroll' | 'card' | 'split-screen';
  scrollSpeed: number;      // pixels per second
  secondsPerCard?: number;  // duration per card in card/split-screen layouts
  fps: 30 | 60;
  animationType?: 'none' | 'fade' | 'slide' | 'slideHorizontal' | 'zoom' | 'blur' | 'flip';
  animationDurationSec?: number; // duration of enter (and exit) window in seconds
  splitPosition?: 'left' | 'right' | 'top' | 'bottom';
  splitRatio?: number;      // fraction of screen for b-roll panel, 0.2–0.8
  characterPosition?: 'left' | 'right'; // whether character name is left or right of actor name
  roleTitlePosition?: 'top' | 'left';   // 'top' = title above entries; 'left' = title in its own left column
  roleTitleColumnWidth?: number;         // % width of left title column when roleTitlePosition='left', default 33
  resolution: {
    width: 1080 | 1920 | 3840 | 7680;
    height: 1080 | 1920 | 2160 | 4320;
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
    departmentHeader: { fontFamily: 'Times New Roman', fontSize: 56, fontWeight: 700, fontStyle: 'normal' },
    roleTitle: { fontFamily: 'Times New Roman', fontSize: 42, fontWeight: 400, fontStyle: 'italic' },
    entryName: { fontFamily: 'Times New Roman', fontSize: 38, fontWeight: 400, fontStyle: 'normal' },
    characterName: { fontFamily: 'Times New Roman', fontSize: 34, fontWeight: 400, fontStyle: 'italic' },
  },
  colors: {
    background: '#000000',
    entryName: '#FFFFFF',
    characterName: '#CCCCCC',
    roleTitle: '#CCCCCC',
    departmentHeader: '#FFD700',
  },
  spacing: {
    lineHeight: 60,
    departmentGap: 0,
    roleGap: 60,
    entryGap: 18,
    titleEntryGap: 24,
    topPadding: 0,
    bottomPadding: 1080,
  },
  layout: {
    columns: 1,
    scrollSpeed: 50,
    fps: 30,
    characterPosition: 'right',
    resolution: { width: 1920, height: 1080 },
  },
};
