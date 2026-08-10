import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { validateToolCall } from '../../feasibility.validator';
import { ChatActionType } from '@shared/types/chat.types';
import type { ActionContext, ToolResult, HumanInputContext } from './types';
import {
  handleUpdateColor, handleUpdateFont, handleUpdateSpacing, handleUpdateLayout,
  handleApplyTemplate, handleAddCreditRole, handleAddCreditEntry,
  handleUpdateRoleStyle, handleUpdateEntryStyle, handleApplyTextEffect, handleAddFreeElement,
  handleAddCardSegment, handleUpdateSequence, handleAddScrollSegment, handleSetFontStyle,
  handleUpdateManifestItem, handleSetRoleLayout, handleStyleCardSegment,
  handleAddSplitScreenSegment, handleGenerateAIHtmlScene,
} from './handlers';
import { retrieveReferenceBlueprints } from '../../embedding.service';

// Wrap a handler with feasibility validation and JSON serialization.
// On validation failure returns a HITL result; on handler error surfaces the error message.
function makeTool<TSchema extends z.ZodObject<any>>(config: {
  name: string;
  description: string;
  schema: TSchema;
  handler: (args: z.infer<TSchema>, ctx: ActionContext) => Promise<ToolResult>;
  ctx: ActionContext;
}) {
  return tool(
    async (args: z.infer<typeof config.schema>) => {
      const validation = validateToolCall(config.name, args as Record<string, any>);
      if (!validation.feasible) {
        const humanInputContext: HumanInputContext = {
          reason: validation.reason ?? 'Validation failed',
          failedAction: config.name,
          suggestedFix: validation.suggestion ? JSON.stringify(validation.suggestion) : undefined,
          options: [
            { label: 'Apply suggestion', action: 'apply_suggestion' },
            { label: 'Skip this action', action: 'skip' },
            { label: 'Cancel',           action: 'cancel' },
          ],
        };
        const result: ToolResult = {
          success: false,
          message: validation.reason ?? 'Validation failed',
          assistantContent: validation.reason ?? 'Validation failed',
          actionType: ChatActionType.HUMAN_INPUT_REQUIRED,
          requiresHumanInput: true,
          humanInputContext,
        };
        return JSON.stringify(result);
      }

      try {
        const result = await config.handler(args as Record<string, any>, config.ctx);
        return JSON.stringify(result);
      } catch (err: any) {
        const humanInputContext: HumanInputContext = {
          reason: err.message ?? 'Tool execution failed',
          failedAction: config.name,
          options: [
            { label: 'Try differently', action: 'retry' },
            { label: 'Skip',            action: 'skip' },
          ],
        };
        const result: ToolResult = {
          success: false,
          message: err.message ?? 'Tool execution failed',
          assistantContent: `Failed to execute ${config.name}: ${err.message}`,
          actionType: ChatActionType.HUMAN_INPUT_REQUIRED,
          requiresHumanInput: true,
          humanInputContext,
        };
        return JSON.stringify(result);
      }
    },
    {
      name: config.name,
      description: config.description,
      schema: config.schema,
    },
  );
}

export function buildDirectorTools(ctx: ActionContext) {
  return [
    makeTool({
      name: 'update_color',
      description:
        'Update one or more color slots in the credits template. ' +
        'Targets: background, entryName, characterName, roleTitle, departmentHeader, accent.',
      schema: z.object({
        target: z.enum(['background', 'entryName', 'characterName', 'roleTitle', 'departmentHeader', 'accent'])
          .describe('Color slot to update'),
        color:  z.string().describe('Hex color code (e.g. #FF0000)'),
        reason: z.string().optional().describe('Brief cinematic justification for the color choice'),
      }),
      handler: handleUpdateColor,
      ctx,
    }),

    makeTool({
      name: 'update_font',
      description:
        'Update font properties for one text element in the credits template. ' +
        'Targets: departmentHeader, roleTitle, entryName, characterName. ' +
        'Only supply the fields you want to change — omitted fields are preserved.',
      schema: z.object({
        target:                 z.enum(['departmentHeader', 'roleTitle', 'entryName', 'characterName']),
        fontFamily:             z.string().optional(),
        fontSize:               z.number().optional().describe('Pixels: departmentHeader 52-64, roleTitle 38-46, entryName 34-42, characterName 30-38'),
        fontWeight:             z.number().optional().describe('100|200|300|400|500|600|700|800|900'),
        fontStyle:              z.enum(['normal', 'italic']).optional(),
        textDecoration:         z.enum(['none', 'underline', 'line-through']).optional(),
        textDecorationStyle:    z.enum(['solid', 'dashed', 'dotted', 'wavy', 'double']).optional(),
        textDecorationColor:    z.string().optional(),
        textDecorationThickness:z.number().optional(),
        color:                  z.string().optional(),
        letterSpacing:          z.number().optional(),
      }),
      handler: handleUpdateFont,
      ctx,
    }),

    makeTool({
      name: 'update_spacing',
      description:
        'Update one or more spacing values in the credits template. ' +
        'Only supply the fields you want to change.',
      schema: z.object({
        lineHeight:    z.number().optional().describe('Pixels between name entries (54-72)'),
        departmentGap: z.number().optional().describe('Blank space before each department header'),
        roleGap:       z.number().optional().describe('Blank space before each role title (50-80)'),
        entryGap:      z.number().optional().describe('Pixels between entries within a role (16-28)'),
        titleEntryGap: z.number().optional().describe('Gap between role title and its entries (20-32)'),
        topPadding:    z.number().optional().describe('Lead-in before the first credit'),
        bottomPadding: z.number().optional().describe('Trail-out after the last credit'),
      }),
      handler: handleUpdateSpacing,
      ctx,
    }),

    makeTool({
      name: 'update_layout',
      description:
        'Update layout and scroll settings in the credits template. ' +
        'Only supply the fields you want to change.',
      schema: z.object({
        columns:              z.number().optional().describe('1 | 2 | 3'),
        scrollSpeed:          z.number().optional().describe('Pixels per second (50-200)'),
        fps:                  z.number().optional().describe('30 | 60'),
        characterPosition:    z.enum(['left', 'right']).optional(),
        roleTitlePosition:    z.enum(['top', 'left']).optional(),
        roleTitleColumnWidth: z.number().optional().describe('Width % of left title column (default 33)'),
      }),
      handler: handleUpdateLayout,
      ctx,
    }),

    makeTool({
      name: 'set_font_style',
      description:
        'Apply a complete font style configuration at any level: ' +
        '(1) template — global default for all roles/entries of a given type; ' +
        '(2) role — per-role style override for a specific credit role; ' +
        '(3) entry — per-entry style override for a specific person. ' +
        'Provide any combination of font fields; omitted fields are preserved (unless replace=true). ' +
        'Prefer this over update_font / update_role_style / update_entry_style when setting multiple font properties at once or applying a coordinated style object.',
      schema: z.object({
        scope: z.enum(['template', 'role', 'entry'])
          .describe(
            'template = global template font target; ' +
            'role = per-role style override (requires targetName); ' +
            'entry = per-entry style override (requires targetName)',
          ),
        templateTarget: z.enum(['departmentHeader', 'roleTitle', 'entryName', 'characterName']).optional()
          .describe('Required when scope=template. The text element type to style.'),
        targetName: z.string().optional()
          .describe('Required when scope=role (exact role title) or scope=entry (exact person name).'),
        replace: z.boolean().optional()
          .describe('true = replace the entire existing style object; false/omitted = merge (default).'),
        fontFamily:              z.string().optional(),
        fontSize:                z.number().optional().describe('Pixels — template.departmentHeader: 52-64, roleTitle: 38-46, entryName: 34-42, characterName: 30-38'),
        fontWeight:              z.number().optional().describe('100|200|300|400|500|600|700|800|900'),
        fontStyle:               z.enum(['normal', 'italic']).optional(),
        color:                   z.string().optional().describe('Hex color code'),
        letterSpacing:           z.number().optional(),
        lineHeight:              z.number().optional(),
        textDecoration:          z.enum(['none', 'underline', 'line-through']).optional(),
        textDecorationStyle:     z.enum(['solid', 'dashed', 'dotted', 'wavy', 'double']).optional(),
        textDecorationColor:     z.string().optional(),
        textDecorationThickness: z.number().optional(),
        textTransform:           z.enum(['none', 'uppercase', 'lowercase', 'capitalize']).optional(),
        isHighlighted:           z.boolean().optional().describe('Renders the text with an accent highlight background'),
      }),
      handler: handleSetFontStyle,
      ctx,
    }),

    makeTool({
      name: 'add_credit_role',
      description:
        'Add a new role to a department in the credits table. Creates the department if it does not exist.',
      schema: z.object({
        departmentName: z.string().describe('Department to add the role to'),
        roleTitle:      z.string().describe('Title of the new role'),
        layoutType:     z.enum(['block', 'inline']).optional().describe('block = entries stacked; inline = entries on same line'),
      }),
      handler: handleAddCreditRole,
      ctx,
    }),

    makeTool({
      name: 'add_credit_entry',
      description:
        'Add a person (entry) to a role in the credits table. Creates department and/or role if they do not exist.',
      schema: z.object({
        departmentName: z.string(),
        roleTitle:      z.string(),
        entryName:      z.string().describe('Full name of the person'),
        characterName:  z.string().optional().describe('Character name (cast entries only)'),
      }),
      handler: handleAddCreditEntry,
      ctx,
    }),

    makeTool({
      name: 'update_role_style',
      description:
        'Apply a style override to a specific role by its title. ' +
        'Only supply the style fields you want to change.',
      schema: z.object({
        roleTitle:     z.string().describe('Exact or approximate role title from the credits'),
        color:         z.string().optional(),
        fontSize:      z.number().optional(),
        fontWeight:    z.number().optional(),
        fontFamily:    z.string().optional(),
        fontStyle:     z.enum(['normal', 'italic']).optional(),
        textDecoration:z.enum(['none', 'underline', 'line-through']).optional(),
        textTransform: z.enum(['none', 'uppercase', 'lowercase', 'capitalize']).optional(),
        letterSpacing: z.number().optional(),
        isHighlighted: z.boolean().optional(),
      }),
      handler: handleUpdateRoleStyle,
      ctx,
    }),

    makeTool({
      name: 'update_entry_style',
      description:
        'Apply a style override to a specific credit entry by the person\'s name. ' +
        'Only supply the style fields you want to change.',
      schema: z.object({
        entryName:     z.string().describe('Exact or approximate person name from the credits'),
        color:         z.string().optional(),
        fontSize:      z.number().optional(),
        fontWeight:    z.number().optional(),
        fontFamily:    z.string().optional(),
        fontStyle:     z.enum(['normal', 'italic']).optional(),
        textDecoration:z.enum(['none', 'underline', 'line-through']).optional(),
        textTransform: z.enum(['none', 'uppercase', 'lowercase', 'capitalize']).optional(),
        letterSpacing: z.number().optional(),
        isHighlighted: z.boolean().optional(),
      }),
      handler: handleUpdateEntryStyle,
      ctx,
    }),

    makeTool({
      name: 'apply_text_effect',
      description:
        'Apply an advanced visual effect (glow, gradient, drop shadow, stroke) to a specific role title or entry name. ' +
        'Use only ONE effectType per call. Do NOT combine gradient and stroke on the same target.',
      schema: z.object({
        target:         z.enum(['role', 'entry']),
        targetName:     z.string().describe('Exact or approximate role title / person name'),
        effectType:     z.enum(['shadow', 'glow', 'gradient', 'stroke']),
        shadowOffsetX:  z.number().optional(),
        shadowOffsetY:  z.number().optional(),
        shadowBlur:     z.number().optional().describe('0-20 px'),
        shadowColor:    z.string().optional(),
        glowColor:      z.string().optional(),
        glowSize:       z.number().optional().describe('4-32 px'),
        glowLayers:     z.number().optional().describe('1-4'),
        gradientColors: z.array(z.string()).optional().describe('2-4 hex color stops'),
        gradientAngle:  z.number().optional().describe('degrees'),
        strokeWidth:    z.number().optional().describe('1-8 px'),
        strokeColor:    z.string().optional(),
      }),
      handler: handleApplyTextEffect,
      ctx,
    }),

    makeTool({
      name: 'add_free_element',
      description:
        'Place a retrieved media asset (logo, divider, overlay, animation) onto the credits canvas.',
      schema: z.object({
        assetId:           z.string().describe('_id of the FreeElementAsset from AVAILABLE ASSETS context'),
        x:                 z.number().describe('Horizontal position 0-1920'),
        y:                 z.number().describe('Vertical position 0-1080'),
        width:             z.number(),
        height:            z.number(),
        fixed:             z.boolean().optional().describe('true = pinned to canvas'),
        startTime:         z.number().optional(),
        durationInSeconds: z.number().optional(),
      }),
      handler: handleAddFreeElement,
      ctx,
    }),

    makeTool({
      name: 'add_card_segment',
        description:
        'Add a standalone card segment (no scroll) to the video sequence timeline. ' +
        'Positions text at a specified area of the 1920×1080 canvas. ' +
        'If roleName is provided, the role is resolved from the credits schema and its live ' +
        'title + entry names are bound via roleId — so the card always shows real credit data at render time. ' +
        'Use staticTitle for a custom label above the entries (e.g. "A Film By") instead of the role title. ' +
        'Insertion order: opening-card is inserted at index 0 by default; end-card appends to the end; ' +
        'card appends to the end. Pass insertAtIndex to override.',
      schema: z.object({
        cardType: z.enum(['card', 'opening-card', 'end-card']).optional()
          .describe('card = standalone mid-sequence; opening-card = intro; end-card = outro. Default: card'),
        label: z.string().describe('Human-readable timeline label (e.g. "Director Card")'),
        durationInSeconds: z.number().describe('Card display duration in seconds (2–15)'),
        position: z.enum(['center', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'bottom-center', 'center-right'])
          .describe('Where on the canvas the text block is placed'),
        backgroundColor: z.string().optional().describe('Background hex color (default #000000)'),
        animationType: z.enum(['fade', 'slide', 'zoom']).optional().describe('Card entrance animation'),
        roleName: z.string().optional()
          .describe('Role title from the credits to reference (e.g. "Directed by"). Resolved to a live roleId at save time.'),
        staticTitle: z.string().optional()
          .describe('Static label above the entry names (e.g. "A Film By"). Replaces the role title line when provided alongside roleName.'),
        staticSubtitle: z.string().optional()
          .describe('Small italic text beneath the entries (e.g. disclaimer, year, production note)'),
        titleColor: z.string().optional().describe('Hex color for the title / label text (default #AAAAAA)'),
        entryColor: z.string().optional().describe('Hex color for the entry names (default #FFFFFF)'),
        fontFamily: z.string().optional().describe('Font family for all text on this card'),
        insertAtIndex: z.number().int().optional()
          .describe('Zero-based position in the sequence array. Omit to use the default: opening-card→0, end-card→last, card→last.'),
      }),
      handler: handleAddCardSegment,
      ctx,
    }),

    makeTool({
      name: 'add_scroll_segment',
      description:
        'Add a new scroll segment to the video timeline with a precise renderManifest — the ordered list of ' +
        'credit roles that scroll within this segment. ' +
        'Use roleNames to include only specific roles (e.g. all roles except the ones already in cards). ' +
        'Use excludeRoleNames to include everything except the named roles. ' +
        'Omit both to include all roles and text-blocks in schema order. ' +
        'Pass insertAtIndex to place the segment at a specific timeline position.',
      schema: z.object({
        label:             z.string().describe('Human-readable timeline label (e.g. "Main Credits")'),
        durationInSeconds: z.number().describe('Scroll duration in seconds (e.g. 120)'),
        roleNames: z.array(z.string()).optional()
          .describe(
            'Ordered list of role titles to include (from CREDIT ROLES & ENTRIES context). ' +
            'Omit to include all roles. Use exact titles.',
          ),
        excludeRoleNames: z.array(z.string()).optional()
          .describe(
            'Role titles to exclude. Useful when certain roles are already shown in card segments. ' +
            'Applied after roleNames filter.',
          ),
        insertAtIndex: z.number().int().optional()
          .describe('Zero-based position in the sequence array. Omit to append at the end.'),
      }),
      handler: handleAddScrollSegment,
      ctx,
    }),

    makeTool({
      name: 'update_sequence',
      description:
        'Update or convert an existing sequence in the video timeline. ' +
        'Use to convert a scroll segment to a card, change card type (card/opening-card/end-card), ' +
        'update duration, position, role binding, or visual overrides. ' +
        'For scroll sequences: use roleNames to replace the renderManifest with specific roles, ' +
        'or excludeRoleNames to remove certain roles from the existing manifest. ' +
        'Identify the sequence by its label (preferred) or current type.',
      schema: z.object({
        sequenceLabel:     z.string().optional().describe('Label of the sequence to update (preferred identifier)'),
        sequenceType:      z.enum(['scroll', 'card', 'opening-card', 'end-card', 'name-card']).optional()
          .describe('Fallback: find the first sequence matching this type'),
        newType:           z.enum(['card', 'opening-card', 'end-card', 'name-card', 'scroll']).optional()
          .describe('New type to convert the sequence to'),
        newLabel:          z.string().optional().describe('Rename the sequence'),
        durationInSeconds: z.number().optional().describe('New display duration in seconds'),
        position:          z.enum(['center', 'top-left', 'top-right', 'bottom-left', 'bottom-right', 'bottom-center', 'center-right']).optional()
          .describe('Card layout position — provide when converting to or repositioning a card'),
        backgroundColor:   z.string().optional(),
        animationType:     z.enum(['fade', 'slide', 'zoom']).optional(),
        roleName:          z.string().optional().describe('Role title from credits to bind live data (card sequences)'),
        staticTitle:       z.string().optional().describe('Static label above entries (e.g. "A Film By")'),
        staticSubtitle:    z.string().optional(),
        titleColor:        z.string().optional(),
        entryColor:        z.string().optional(),
        fontFamily:        z.string().optional(),
        roleNames: z.array(z.string()).optional()
          .describe(
            'Scroll sequences only: replace the renderManifest with exactly these role titles. ' +
            'Use exact titles from CREDIT ROLES & ENTRIES context.',
          ),
        excludeRoleNames: z.array(z.string()).optional()
          .describe(
            'Scroll sequences only: remove these roles from the existing renderManifest. ' +
            'Use when certain roles have been moved to card segments.',
          ),
        splitScreenPosition: z.enum(['left', 'right', 'top', 'bottom']).optional()
          .describe('Split-screen only: which side of the canvas shows the b-roll panel'),
        brollRatio: z.number().min(0.2).max(0.8).optional()
          .describe('Split-screen only: fraction of canvas width/height for the b-roll panel (0.2–0.8, default 0.4)'),
      }),
      handler: handleUpdateSequence,
      ctx,
    }),

    makeTool({
      name: 'set_role_layout',
      description:
        'Set layout overrides for a specific role: characterPosition (left/right), ' +
        'roleTitlePosition (top/left), or column count. ' +
        'Stored as a per-role override — does not affect the global template. ' +
        'Use when a single role needs a different layout from the rest of the credits.',
      schema: z.object({
        roleTitle:         z.string().describe('Exact or approximate role title from the credits'),
        characterPosition: z.enum(['left', 'right']).optional()
          .describe('Which side character names appear relative to entry names'),
        roleTitlePosition: z.enum(['top', 'left']).optional()
          .describe('top = role title above entries; left = role title in a left column beside entries'),
        columns:           z.number().int().min(1).max(3).optional()
          .describe('Number of columns for entries within this role (1, 2, or 3)'),
      }),
      handler: handleSetRoleLayout,
      ctx,
    }),

    makeTool({
      name: 'style_card_segment',
      description:
        'Update the visual style of an existing card segment (opening-card, end-card, card, name-card). ' +
        'Use elementTarget to scope changes: "title" targets the role-title or static-label text; ' +
        '"entries" targets the live entry-names text; "all" applies to every text element. ' +
        'Also updates backgroundColor and animationType on the same call.',
      schema: z.object({
        sequenceLabel: z.string().describe('Label of the card segment to style'),
        elementTarget: z.enum(['title', 'entries', 'all']).optional()
          .describe('Which text elements to apply font/color changes to (default: all)'),
        backgroundColor: z.string().optional().describe('Card background hex color'),
        animationType:   z.enum(['fade', 'slide', 'zoom']).optional(),
        color:           z.string().optional().describe('Text hex color'),
        fontSize:        z.number().optional().describe('Font size in pixels'),
        fontWeight:      z.number().optional().describe('100|200|300|400|500|600|700|800|900'),
        fontFamily:      z.string().optional(),
        fontStyle:       z.enum(['normal', 'italic']).optional(),
        letterSpacing:   z.number().optional(),
        textTransform:   z.enum(['none', 'uppercase', 'lowercase', 'capitalize']).optional(),
        textAlign:       z.enum(['left', 'center', 'right']).optional(),
      }),
      handler: handleStyleCardSegment,
      ctx,
    }),

    makeTool({
      name: 'add_split_screen_segment',
      description:
        'Add a split-screen segment to the video timeline — credits scroll on one side while a b-roll ' +
        'panel occupies the other. ' +
        'splitScreenPosition controls which side the b-roll appears on. ' +
        'brollRatio sets how much of the canvas width (or height) the b-roll panel takes. ' +
        'Use roleNames / excludeRoleNames to control which credit roles appear in the scroll portion.',
      schema: z.object({
        label:              z.string().describe('Human-readable timeline label (e.g. "Cast Split Screen")'),
        durationInSeconds:  z.number().describe('Segment duration in seconds'),
        splitScreenPosition: z.enum(['left', 'right', 'top', 'bottom'])
          .describe('Side of the canvas where the b-roll panel appears (credits scroll on the opposite side)'),
        brollRatio:         z.number().min(0.2).max(0.8).optional()
          .describe('Fraction of canvas for the b-roll panel (0.2–0.8, default 0.4)'),
        roleNames:          z.array(z.string()).optional()
          .describe('Ordered list of role titles to include in the scroll. Omit to include all roles.'),
        excludeRoleNames:   z.array(z.string()).optional()
          .describe('Role titles to exclude from the scroll (applied after roleNames filter).'),
        insertAtIndex:      z.number().int().optional()
          .describe('Zero-based timeline position. Omit to append at the end.'),
      }),
      handler: handleAddSplitScreenSegment,
      ctx,
    }),

    makeTool({
      name: 'update_manifest_item',
      description:
        'Update layout constraints (width, alignment), typography, or row-grouping for a specific item inside a scroll segment\'s renderManifest. ' +
        'Use for commands like "constrain the production notice to 800px and align it right" or ' +
        '"put Director and Producer in the same row" (call this tool twice with a matching rowGroup string). ' +
        'Identify the item by roleName (for role-type items) or textContent (for text-block items). ' +
        'Changes are merged into the existing styleOverride — unspecified fields are left unchanged.',
      schema: z.object({
        sequenceLabel: z.string().describe('Label of the scroll sequence containing the item'),
        roleName:      z.string().optional().describe('Exact role title — use for role-type manifest items'),
        textContent:   z.string().optional().describe('Text to match — use to identify text-block manifest items'),
        width:         z.number().optional().describe('Max-width in px for the item container (e.g. 800). Omit to keep full width.'),
        textAlign:     z.enum(['left', 'center', 'right']).optional(),
        color:         z.string().optional(),
        fontSize:      z.number().optional(),
        fontWeight:    z.number().optional(),
        fontFamily:    z.string().optional(),
        letterSpacing: z.number().optional(),
        textTransform: z.enum(['none', 'uppercase', 'lowercase', 'capitalize']).optional(),
        rowGroup:      z.string().nullable().optional()
          .describe(
            'Assign this item to a named row group — items sharing the same rowGroup string AND adjacent in ' +
            'manifest order render side-by-side in one row. To group two roles, call this tool twice (once per role) ' +
            'with the same rowGroup string (e.g. "hero-row"). To remove the item from any group, pass null. ' +
            'Note: the two items must already be adjacent in the manifest order; use update_sequence with roleNames ' +
            'first if they are not.',
          ),
      }),
      handler: handleUpdateManifestItem,
      ctx,
    }),

    tool(
      async ({ stylePrompt, genre, limit }: { stylePrompt: string; genre?: string; limit?: number }) => {
        try {
          const results = await retrieveReferenceBlueprints(stylePrompt, genre, limit ?? 3);
          if (!results.length) {
            return JSON.stringify({ found: false, blueprints: [] });
          }
          return JSON.stringify({
            found: true,
            blueprints: results.map((r) => ({
              name: r.name,
              description: r.description,
              structureBlueprint: r.structureBlueprint,
            })),
          });
        } catch (err: any) {
          return JSON.stringify({ found: false, error: err.message, blueprints: [] });
        }
      },
      {
        name: 'retrieve_style_blueprints',
        description:
          'Search the reference blueprint library for professionally designed templates matching a visual style, genre, or mood. ' +
          'Call this BEFORE apply_template when the user requests a full style overhaul. ' +
          "Use the returned structureBlueprint values to populate apply_template's colors, fonts, and spacing.",
        schema: z.object({
          stylePrompt: z.string().describe('Visual style, mood, or genre to search for (e.g. "noir dark mysterious", "vibrant neon sci-fi")'),
          genre:       z.string().optional().describe('Optional genre filter (e.g. "noir", "sci-fi", "minimal")'),
          limit:       z.number().optional().describe('Number of blueprints to retrieve (default 3, max 5)'),
        }),
      },
    ),

    makeTool({
      name: 'apply_template',
      description:
        'Generate and apply a complete cinematic credits template. Use when the user asks for a full style overhaul.',
      schema: z.object({
        name:        z.string().optional(),
        description: z.string().optional(),
        genre:       z.string().optional(),
        colors: z.object({
          background:       z.string(),
          entryName:        z.string(),
          characterName:    z.string(),
          roleTitle:        z.string(),
          departmentHeader: z.string(),
          accent:           z.string().optional(),
        }).optional(),
        fonts: z.object({
          departmentHeader: z.record(z.any()).optional(),
          roleTitle:        z.record(z.any()).optional(),
          entryName:        z.record(z.any()).optional(),
          characterName:    z.record(z.any()).optional(),
        }).optional(),
        spacing: z.object({
          lineHeight:    z.number().optional(),
          departmentGap: z.number().optional(),
          roleGap:       z.number().optional(),
          entryGap:      z.number().optional(),
          titleEntryGap: z.number().optional(),
          topPadding:    z.number().optional(),
          bottomPadding: z.number().optional(),
        }).optional(),
        layout: z.object({
          scrollSpeed:       z.number().optional(),
          columns:           z.number().optional(),
          fps:               z.number().optional(),
          characterPosition: z.string().optional(),
          roleTitlePosition: z.string().optional(),
        }).optional(),
      }),
      handler: handleApplyTemplate,
      ctx,
    }),

    makeTool({
      name: 'generate_ai_html_scene',
      description:
        'Generate a fully AI-authored HTML/CSS layout for an AI scene. ' +
        'Use when the user asks to "create an AI scene", "generate a visual layout", "make it cinematic", ' +
        'or describes a visual effect (e.g. "drifting starfield", "neon glow title"). ' +
        'targetKind chooses whether the AI scene lives in the sequential timeline (sequence) or as ' +
        'a free-floating overlay (overlay). For overlays, the free element must already exist with type=ai-html.',
      schema: z.object({
        targetKind:       z.enum(['sequence', 'overlay']).optional().describe('Where the AI scene lives. Default: sequence'),
        sequenceId:       z.string().optional().describe('ID of the target ai-html sequence (required when targetKind=sequence)'),
        overlayId:        z.string().optional().describe('ID of the target ai-html free element overlay (required when targetKind=overlay)'),
        prompt:           z.string().describe('Scene description — style, mood, visual effect, color palette'),
        durationInSeconds: z.number().optional().describe('Optional duration override for the target'),
      }),
      handler: handleGenerateAIHtmlScene,
      ctx,
    }),
  ];
}
