// ============================================================
//  Shared Credit Schema Types
//  Source of truth for all credit data contracts across client/server.
// ============================================================

export interface CreditEntry {
  id: string;          // Frontend generated or fallback ID
  _id?: string;        // Mongoose ObjectId
  name: string;
  note?: string;       // e.g., "uncredited", "additional photography"
  flagged?: boolean;   // AI consistency check flag
}

export interface Role {
  id: string;
  _id?: string;
  title: string;
  order: number;
  entries: CreditEntry[];
}

export interface Department {
  id: string;
  _id?: string;
  name: string;
  order: number;
  roles: Role[];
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
