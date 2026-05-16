// Shared constants for chat action types — used by both server and client.
// Import via @shared/types/chat.types on both sides.

export const ChatActionType = {
  TEMPLATE_CREATED:      'template_created',
  MODIFICATIONS_UPDATED: 'modifications_updated',
  OVERRIDES_UPDATED:     'overrides_updated',
  CREDITS_UPDATED:       'credits_updated',
  HUMAN_INPUT_REQUIRED:  'human_input_required',
} as const;

export type ChatActionType = typeof ChatActionType[keyof typeof ChatActionType];

// Shape of the data payload the server sends for each action type.
// Keep in sync with chat.controller.ts ActionResult.
export interface ChatActionResult {
  actionType: ChatActionType;
  message: string;
  creditsUsed: number;
  project: unknown;
  // TEMPLATE_CREATED
  template?: unknown;
  templateId?: string;
  // MODIFICATIONS_UPDATED
  modifications?: Record<string, unknown>;
  // CREDITS_UPDATED
  credit?: unknown;
  // HUMAN_INPUT_REQUIRED
  humanInputContext?: {
    reason: string;
    failedAction: { toolName: string; args: Record<string, unknown> };
    options: Array<{ label: string; description: string }>;
    suggestion?: Record<string, unknown>;
  };
}
