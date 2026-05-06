import { TemplateObject } from './template.types';

export interface AnimationAsset {
  assetUrl: string;
  animationType: 'rotate' | 'pulse' | 'fade-in';
  speed: number;
  iteration: string;  // 'infinite' or a numeric count as string e.g. '3'
  position: 'left' | 'right' | 'top' | 'bottom';
  x: number;          // translate-offset X from inline position (0 = no offset)
  y: number;          // translate-offset Y from inline position (0 = no offset)
  width?: number;
  height?: number;
}

// Standalone element placed freely, not tied to any credit entry.
// fixed=false (default): positioned within scroll content, travels with credits.
// fixed=true: pinned to the canvas frame, stays still while credits scroll behind it.
export interface FreeElement {
  id: string;
  type: 'image' | 'animation';
  url: string;
  x: number;            // px from left of 1920px canvas
  y: number;            // px from top (scroll content when relative; canvas when fixed)
  width?: number;
  height?: number;
  fixed?: boolean;      // true = pinned to canvas; false/undefined = scrolls with credits
  animationType?: 'rotate' | 'pulse' | 'fade-in';
  speed?: number;
  iteration?: string;
}

export interface StyleOverride {
  color?: string;
  fontSize?: number;
  fontWeight?: number;
  fontFamily?: string;
  fontStyle?: 'normal' | 'italic';
  textDecoration?: 'none' | 'underline' | 'line-through';
  letterSpacing?: number;
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  isHighlighted?: boolean;
  offsetX?: number;
  offsetY?: number;
  zIndex?: number;
  position?: 'left' | 'right' | 'top' | 'bottom';
  isFixed?: boolean;
  columns?: 1 | 2 | 3;
  characterPosition?: 'left' | 'right';
  imageMaxWidth?: number;
  imageMaxHeight?: number;
  imageBorderRadius?: number;
  imageOpacity?: number;
  imageObjectFit?: 'contain' | 'cover' | 'fill' | 'none';
}

export interface ElementOverride {
  targetId: string; // The ObjectId of the Department, Role, or Entry
  overrides: StyleOverride;
  animationAsset?: AnimationAsset;
}

export interface VideoDeliverable {
  id?: string;
  _id?: string;
  videoName: string;
  baseTemplateId: string | TemplateObject;
  templateModifications?: Partial<TemplateObject>;
  departmentOverrides?: ElementOverride[];
  roleOverrides?: ElementOverride[];
  entryOverrides?: ElementOverride[];
  freeElements?: FreeElement[];
  renderStatus: 'pending' | 'rendering' | 'completed' | 'failed';
  exportUrl?: string;
}

export interface ProjectSchema {
  id?: string;
  _id?: string;
  projectName: string;
  creditId: string;
  videos: VideoDeliverable[];
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}
