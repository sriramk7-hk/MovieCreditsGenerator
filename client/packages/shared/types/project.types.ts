import { TemplateObject } from './template.types';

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
