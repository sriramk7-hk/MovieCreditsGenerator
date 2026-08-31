// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createReactAgent } = require('@langchain/langgraph/prebuilt') as {
  createReactAgent: (cfg: {
    llm: any;
    tools: any[];
    prompt?: string;
  }) => { invoke: (input: any, config?: any) => Promise<{ messages: any[] }> };
};
import { ChatGoogle } from '@langchain/google';
import { HumanMessage, ToolMessage } from '@langchain/core/messages';
import { buildDirectorTools } from '../director-assistant-agent/tools';
import type { ActionContext, ToolResult } from '../states';
import { TEMPLATE_APPLY_SYSTEM_PROMPT } from './prompt';

// Tools this agent uses — subset of the director-assistant toolset. We intentionally
// exclude apply_template + the four global tweak tools (update_color/font/spacing/layout)
// because the pre-pass already applied templateModifications verbatim.
const ALLOWED_TOOL_NAMES = new Set([
  'add_scroll_segment',
  'add_card_segment',
  'add_split_screen_segment',
  'update_sequence',
  'update_manifest_item',
  'update_role_style',
  'update_entry_style',
  'apply_text_effect',
  'set_role_layout',
  'set_font_style',
  'style_card_segment',
  'add_free_element',
]);

function extractToolResults(messages: any[]): ToolResult[] {
  const results: ToolResult[] = [];
  for (const msg of messages) {
    if (msg instanceof ToolMessage) {
      try {
        const parsed = JSON.parse(msg.content as string);
        if (parsed && typeof parsed === 'object' && 'success' in parsed) {
          results.push(parsed as ToolResult);
        }
      } catch {
        // non-JSON — skip
      }
    }
  }
  return results;
}

function sumTokens(messages: any[]): number {
  return messages.reduce((sum: number, m: any) => {
    const meta = m.usage_metadata;
    if (!meta) return sum;
    const total = meta.total_tokens
      ?? ((meta.input_tokens ?? 0) + (meta.output_tokens ?? 0));
    return sum + total;
  }, 0);
}

export async function runTemplateApplyAgent(params: {
  ctx: ActionContext;
  briefing: string;
}): Promise<{
  content: string;
  toolResults: ToolResult[];
  tokensUsed: number;
}> {
  const model = new ChatGoogle({
    apiKey:      process.env.GEMINI_API_KEY,
    model:       process.env.GEMINI_MODEL ?? 'gemini-2.0-flash',
    temperature: 0.3,
  });

  // Build director tools bound to this ctx, then filter to the ones this agent should use.
  const allTools = buildDirectorTools(params.ctx);
  const tools = allTools.filter((t: any) => ALLOWED_TOOL_NAMES.has(t.name));

  const agent = createReactAgent({
    llm:    model,
    tools,
    prompt: TEMPLATE_APPLY_SYSTEM_PROMPT,
  });

  const humanMessage = new HumanMessage(params.briefing);

  const result = await agent.invoke(
    { messages: [humanMessage] },
    // Recursion limit governs max total steps (each tool call + model turn is a step).
    // 20 tool calls * 2 = ~40 steps, plus overhead.
    { recursionLimit: 50 },
  );

  const toolResults = extractToolResults(result.messages);
  const tokensUsed  = sumTokens(result.messages);

  const lastAI = [...result.messages].reverse().find(
    (m: any) => m._getType?.() === 'ai' || m.constructor?.name === 'AIMessage',
  );
  const content = lastAI ? String(lastAI.content) : '';

  return { content, toolResults, tokensUsed };
}
