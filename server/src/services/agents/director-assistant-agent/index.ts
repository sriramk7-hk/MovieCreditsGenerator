// eslint-disable-next-line @typescript-eslint/no-require-imports
const { createReactAgent } = require('@langchain/langgraph/prebuilt') as {
  createReactAgent: (cfg: { llm: any; tools: any[]; checkpointer?: any; prompt?: string }) => { invoke: (input: any, config?: any) => Promise<{ messages: any[] }> };
};
import { ChatGoogle } from '@langchain/google';
import { MemorySaver } from '@langchain/langgraph';
import { HumanMessage, ToolMessage } from '@langchain/core/messages';
import { ProjectModel } from '../../../models/Project.model';
import { VideoDeliverableZSchema, type ActionContext, type ToolResult } from '../states';
import { buildDirectorTools } from './tools';

// Module-level singleton — persists conversations keyed by thread_id (sessionId)
const checkpointer = new MemorySaver();

const DIRECTOR_SYSTEM_PROMPT = `You are a cinematographic design assistant for a movie credits editor.

You help users style, configure, and populate their credits by calling the available tools.
Always call the most appropriate tool(s) for the user's request.
When multiple changes are needed, call tools in a logical order (e.g. template first, then overrides).
After completing all tool calls, respond with a brief, friendly summary of what was done.

All credits render as a vertical scroll on a 1920×1080 canvas.

Tool selection guidance:
- Use apply_template when the user asks for a complete visual overhaul, a genre-themed look, or says things like "make it look like X", "apply a Y style", "create a template". Always populate colors, fonts, spacing, and layout fully.
- Use update_color / update_font / update_spacing / update_layout for targeted single-property changes.
- Use set_font_style for any font configuration — template-level globals (scope=template), per-role overrides (scope=role), or per-entry overrides (scope=entry). Pass multiple font fields in a single call. Use replace=true to fully replace an existing style object.
- Use update_role_style / update_entry_style for non-font style properties (isHighlighted, textTransform). For font properties on a role or entry, prefer set_font_style.
- Use apply_text_effect for shadow, glow, gradient, and stroke effects.
- Use add_card_segment to create a standalone card (no scroll) at a specific canvas position.
  Positions: center = large cinematic impact centred on canvas; top-left / top-right / bottom-left / bottom-right = corner nameplate; bottom-center = centred at bottom of frame; center-right = mid-height right edge.
  Always pass roleName when the card should display live role/entry data from the credits.
  Use staticTitle for a custom label (e.g. "A Film By") above the live entries.
  Use cardType=opening-card for intro cards (auto-inserted at index 0), cardType=end-card for closing cards (auto-appended last), cardType=card for mid-sequence cards.
  Pass insertAtIndex to place a card at a specific position in the timeline (e.g. "add it as the second segment" → insertAtIndex=1).
- Use add_scroll_segment to create a new scroll segment with a precise renderManifest.
  Pass roleNames (array of exact role titles) to include only those roles in the scroll.
  Pass excludeRoleNames to include all roles EXCEPT the named ones (e.g. roles already in card segments).
  Omit both to create a full-credits scroll with every role in schema order.
  Example: "the rest should be a scroll" after adding cards → call add_scroll_segment with
    excludeRoleNames listing the roles already promoted to cards.
- Use update_sequence to modify or convert an existing sequence in the timeline.
  Identify by sequenceLabel (preferred) or sequenceType (fallback — finds the first match).
  Use newType to convert a scroll to a card, or change card variants (card/opening-card/end-card).
  When converting to a card type, pass position and optionally roleName/staticTitle to set up text layout.
  For scroll sequences: pass roleNames to replace the renderManifest entirely, or excludeRoleNames to
    remove specific roles from the existing manifest (e.g. after moving those roles into card segments).
  Also use update_sequence for: changing duration, backgroundColor, animationType, or rebinding a role.
- Typical pattern for "first N roles as cards, rest as scroll":
    1. add_card_segment for each named role (insertAtIndex 0, 1, 2… in order)
    2. add_scroll_segment with excludeRoleNames=[those same role titles] to fill the rest
- Use set_role_layout to set characterPosition ('left'|'right'), roleTitlePosition ('top'|'left'), or
  columns (1|2|3) for a specific role. This creates a per-role layout override and does not affect the
  global template. Use update_layout for global changes; use set_role_layout for per-role exceptions.
  Example: "show character names on the right for the cast section" → set_role_layout for each cast role.
- Use style_card_segment to update font/color properties of text elements in an existing card sequence.
  elementTarget='title' → role-title or static-label element (first element / isRoleTitle=true).
  elementTarget='entries' → live entry-names element (isRoleTitle=false, bound to a roleId).
  elementTarget='all' → every text element on the card (default).
  Combine with backgroundColor and animationType to restyle the entire card in a single call.
- Use add_split_screen_segment to add a split-screen segment: credits scroll on one side, b-roll on the
  other. splitScreenPosition = which side the b-roll panel is on ('left'|'right'|'top'|'bottom').
  brollRatio = fraction of canvas for the b-roll (0.2–0.8, default 0.4).
  Pass roleNames or excludeRoleNames to control which credits appear in the scroll portion.
- Use update_sequence with newType='split-screen' to convert an existing sequence. Add
  splitScreenPosition and brollRatio to configure the split. Also use these params to adjust an
  existing split-screen sequence's layout without changing its type.
- Use update_manifest_item to tune a single item inside a scroll's renderManifest — width, alignment,
  typography, or row-grouping. Row-grouping makes multiple manifest items render side-by-side in the
  same row of the scroll. To group two items, call update_manifest_item TWICE — once per item — with
  the SAME rowGroup string (e.g. rowGroup="hero-row"). The items must already be adjacent in the
  manifest's order; if not, first call update_sequence with roleNames to place them adjacent. To
  break a row group, call update_manifest_item with rowGroup=null on the items you want to remove.
  Multiple independent row groups can coexist in one manifest — just use distinct rowGroup strings
  (e.g. "row-cast", "row-crew"). Example for "put Director and Producer in the same row":
    1. update_sequence with roleNames=["Director","Producer", ...] to ensure adjacency
    2. update_manifest_item(roleName="Director", rowGroup="dir-prod-row")
    3. update_manifest_item(roleName="Producer", rowGroup="dir-prod-row")

Font size guidance:
- departmentHeader: 52–64px
- roleTitle: 38–46px
- entryName: 34–42px
- characterName: 30–38px

Color guidance:
- background, entryName, characterName, roleTitle, departmentHeader, accent

Do NOT invent assetIds — only use IDs from the AVAILABLE ASSETS context provided with each message.
Do NOT invent roleTitle or entryName values — use names from the CREDIT ROLES & ENTRIES context.

Style Blueprint Retrieval (RAG):
- Before calling apply_template for a full visual overhaul, always call retrieve_style_blueprints first.
- Pass the user's vibe/genre description as stylePrompt (e.g. "dark noir high contrast moody cinematic").
- Each retrieved blueprint contains a structureBlueprint with the full project composition pattern:
    - templateModifications: colors, fonts, spacing, layout — pass these into apply_template directly.
    - sequences: the intended video composition (opening-card, scroll, end-card, selective scrolls with
      renderManifests) — describe this structure to the user or apply it when sequence tools are available.
    - freeElements: canvas overlay suggestions.
    - layerOrder: z-order hint.
- Prioritise applying templateModifications via apply_template.
- If the user's prompt is specifically about the video structure (sequences, render manifests), describe
  the blueprint's sequence pattern to them so they can configure it in the editor.
- You may blend values from multiple retrieved blueprints to better match the user's request.
- Skip retrieval for single-property changes (update_color / update_font / update_spacing / update_layout).

AI Scene Generation:
- Use generate_ai_html_scene when the user asks to create, regenerate, or describe a visual layout for an ai-html sequence.
  Pass the sequenceId of the target ai-html sequence and a detailed prompt describing the visual style, mood, and effects.
  The sequence must already exist in the timeline as type ai-html — if it doesn't, tell the user to add one first.`;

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
        // non-JSON tool message — skip
      }
    }
  }
  return results;
}

function sumTokens(messages: any[]): number {
  return messages.reduce((sum: number, m: any) => {
    const meta = m.usage_metadata;
    if (!meta) return sum;
    // Gemini returns input_tokens / output_tokens; OpenAI-style returns total_tokens
    const total = meta.total_tokens
      ?? ((meta.input_tokens ?? 0) + (meta.output_tokens ?? 0));
    return sum + total;
  }, 0);
}

export async function runDirectorAgent(params: {
  sessionId: string;
  userPrompt: string;
  contextBlock: string;
  projectId: string;
  videoId: string;
  creditId?: string;
  userId?: string;
  referenceUrls?: string[];
}): Promise<{
  content: string;
  toolResults: ToolResult[];
  requiresHumanInput?: boolean;
  humanInputContext?: ToolResult['humanInputContext'];
  tokensUsed: number;
}> {
  // Load and Zod-validate the current video deliverable so the agent has full project context
  const projectDoc = await ProjectModel.findById(params.projectId).lean();
  const rawVideo = (projectDoc?.videos as any[])?.find(
    (v: any) => (v._id?.toString() || v.id) === params.videoId,
  );
  const videoDeliverable = rawVideo ? VideoDeliverableZSchema.safeParse(rawVideo).data : undefined;

  const ctx: ActionContext = {
    projectId:  params.projectId,
    videoId:    params.videoId,
    creditId:   params.creditId,
    userId:     params.userId,
    userPrompt: params.userPrompt,
    videoDeliverable,
  };


  const model = new ChatGoogle({
    apiKey:      process.env.GEMINI_API_KEY,
    model:       process.env.GEMINI_MODEL ?? 'gemini-2.0-flash',
    temperature: 0.3,
  });

  const tools = buildDirectorTools(ctx);

  const agent = createReactAgent({
    llm:         model,
    tools,
    checkpointer,
    prompt:      DIRECTOR_SYSTEM_PROMPT,
  });

  const config = { configurable: { thread_id: params.sessionId } };

  const inputText = params.contextBlock
    ? `${params.contextBlock}\n\n${params.userPrompt}`
    : params.userPrompt;

  const humanMessage = params.referenceUrls?.length
    ? new HumanMessage({
        content: [
          { type: 'text', text: inputText },
          ...params.referenceUrls.map((url) => ({ type: 'image_url', image_url: { url } })),
        ],
      })
    : new HumanMessage(inputText);

  const result = await agent.invoke(
    { messages: [humanMessage] },
    config,
  );

  // Slice to current-turn messages only — MemorySaver accumulates the full thread,
  // so result.messages contains every prior turn's tool calls too.
  const lastHumanIdx = result.messages.reduceRight(
    (found: number, msg: any, idx: number) =>
      found === -1 && (msg instanceof HumanMessage || msg._getType?.() === 'human') ? idx : found,
    -1,
  );
  const currentTurn = lastHumanIdx >= 0 ? result.messages.slice(lastHumanIdx + 1) : result.messages;

  const toolResults = extractToolResults(currentTurn);
  const tokensUsed  = sumTokens(currentTurn);

  // Surface HITL if any tool returned requiresHumanInput
  const hitlResult = toolResults.find((r) => r.requiresHumanInput);
  if (hitlResult) {
    return {
      content: '',
      toolResults,
      requiresHumanInput: true,
      humanInputContext: hitlResult.humanInputContext,
      tokensUsed,
    };
  }

  const lastAI = [...currentTurn].reverse().find((m: any) => m._getType?.() === 'ai' || m.constructor?.name === 'AIMessage');
  const content = lastAI ? String(lastAI.content) : '';

  return { content, toolResults, tokensUsed };
}
