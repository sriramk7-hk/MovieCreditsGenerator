// ============================================================
//  Shared Credit Schema Types
//  Source of truth for all credit data contracts across client/server.
// ============================================================

export interface StyleOverride {
  color?: string;
  fontSize?: number;
  fontWeight?: 'light' | 'normal' | 'bold';
  fontFamily?: string;
  letterSpacing?: number;
  textTransform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize';
  isHighlighted?: boolean;
}

export interface CreditEntry {
  id: string;
  name: string;
  note?: string;       // e.g., "uncredited", "additional photography"
  flagged?: boolean;   // AI consistency check flag
  styleOverride?: StyleOverride;
}

export interface Role {
  id: string;
  title: string;
  order: number;
  entries: CreditEntry[];
  styleOverride?: StyleOverride;
}

export interface Department {
  id: string;
  name: string;
  order: number;
  roles: Role[];
  styleOverride?: StyleOverride;
}

export interface ConsistencyWarning {
  type: 'spelling' | 'duplicate' | 'formatting';
  message: string;
  entryIds: string[];
  suggestion?: string;
}

import { TemplateObject } from './template.types';

export interface CreditSchema {
  id?: string;
  _id?: string;
  projectName: string;
  departments: Department[];
  totalEntries: number;
  createdAt: string;
  updatedAt: string;
  status: 'pending' | 'parsing' | 'completed' | 'failed';
  error?: string;
  templateId?: string | TemplateObject;
  templateModifications?: Partial<TemplateObject>;
  consistencyWarnings?: ConsistencyWarning[];
}
