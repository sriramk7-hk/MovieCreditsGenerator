// ============================================================
//  Shared Credit Schema Types
//  Source of truth for all credit data contracts across client/server.
// ============================================================

export interface CreditEntry {
  id: string;          // Frontend generated or fallback ID
  _id?: string;        // Mongoose ObjectId
  type?: 'text' | 'image'; // Support for logo/image rendering
  name: string;        // If type='image', this acts as alt text
  characterName?: string; // Optional character name (e.g. "as Batman")
  imageUrl?: string;   // URL to the logo/image asset
  note?: string;       // e.g., "uncredited", "additional photography"
  flagged?: boolean;   // AI consistency check flag
}

// Polymorphic union for items inside a role's entries array
export type RoleItem = CreditEntry | ScrollTextBlock;

export interface Role {
  id: string;
  _id?: string;
  itemType?: 'role';
  title: string;
  order: number;
  layoutType?: 'block' | 'inline'; // 'inline' allows roles to sit side-by-side
  entries: RoleItem[];
}

// Style fields for inline text blocks — same as FontConfig text effects but no positional offsets
export interface ScrollTextBlockStyle {
  color?: string;
  fontSize?: number;
  fontWeight?: number;
  fontFamily?: string;
  fontStyle?: 'normal' | 'italic';
  letterSpacing?: number;
  textTransform?: 'none' | 'capitalize' | 'lowercase' | 'uppercase';
  textAlign?: 'left' | 'center' | 'right';
  textShadowOffsetX?: number;
  textShadowOffsetY?: number;
  textShadowBlur?: number;
  textShadowColor?: string;
  strokeWidth?: number;
  strokeColor?: string;
  gradientColors?: string[];
  gradientAngle?: number;
  glowColor?: string;
  glowSize?: number;
  glowLayers?: number;
}

// Arbitrary inline text block — inserted between roles within a department
export interface ScrollTextBlock {
  id: string;
  _id?: string;
  itemType: 'text-block';
  textContent: string;
  order: number;
  styleOverride?: ScrollTextBlockStyle;
}

// Polymorphic union for items inside a department's roles array
export type SectionItem = Role | ScrollTextBlock;

// Type guard — works for both dept-level (SectionItem) and entry-level (RoleItem) contexts
export function isTextBlock(item: SectionItem | RoleItem): item is ScrollTextBlock {
  return (item as ScrollTextBlock).itemType === 'text-block';
}

export interface Department {
  id: string;
  _id?: string;
  name: string;
  order: number;
  roles: SectionItem[];   // field name unchanged; type widened to SectionItem[]
}

export interface ConsistencyWarning {
  type: 'spelling' | 'duplicate' | 'formatting';
  message: string;
  entryIds: string[];  // Now should point to Mongoose ObjectIds
  suggestion?: string;
}

export interface CreditSchema {
  id?: string;
  _id?: string;
  userId?: string;     // Reference to User
  departments: Department[];
  totalEntries: number;
  createdAt: string;
  updatedAt: string;
  status: 'pending' | 'parsing' | 'completed' | 'failed';
  error?: string;
  consistencyWarnings?: ConsistencyWarning[];
}
