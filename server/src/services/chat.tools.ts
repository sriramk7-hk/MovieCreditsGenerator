/**
 * Gemini function declarations for the Director's Assistant chat agent.
 * Kept separate for modularity — import into gemini.service.ts and future agents.
 *
 * All declarations live in a single functionDeclarations array so Gemini can
 * pick the most appropriate action for any given user message.
 */

const FONT_SIZE_HINT: Record<string, string> = {
  departmentHeader: '52–64',
  roleTitle:        '38–46',
  entryName:        '34–42',
  characterName:    '30–38',
};

function fontProperties(target: keyof typeof FONT_SIZE_HINT) {
  return {
    family:             { type: 'string', description: 'Google Font name (e.g. "Playfair Display")' },
    size:               { type: 'number', description: `Font size in pixels for 1080p canvas (${FONT_SIZE_HINT[target]})` },
    weight:             { type: 'number', description: '100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900' },
    style:              { type: 'string', description: 'normal | italic' },
    decoration:         { type: 'string', description: 'none | underline | line-through' },
    decorationStyle:    { type: 'string', description: 'solid | dashed | dotted | wavy | double' },
    decorationColor:    { type: 'string', description: 'Hex color for the decoration line' },
    decorationThickness:{ type: 'number', description: 'Decoration line thickness in pixels' },
  };
}

/** Style override properties shared by update_role_style and update_entry_style. */
const STYLE_OVERRIDE_PROPERTIES = {
  color:                { type: 'string',  description: 'Text color (hex, e.g. #FF0000)' },
  fontSize:             { type: 'number',  description: 'Font size in pixels' },
  fontFamily:           { type: 'string',  description: 'Font family name (e.g. "Roboto")' },
  fontWeight:           { type: 'number',  description: '100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900' },
  fontStyle:            { type: 'string',  description: 'normal | italic' },
  textDecoration:       { type: 'string',  description: 'none | underline | line-through' },
  textDecorationStyle:  { type: 'string',  description: 'solid | dashed | dotted | wavy | double' },
  textDecorationColor:  { type: 'string',  description: 'Hex color for the decoration line' },
  textDecorationThickness: { type: 'number', description: 'Decoration line thickness in pixels' },
  letterSpacing:        { type: 'number',  description: 'Letter spacing in pixels' },
  textTransform:        { type: 'string',  description: 'none | uppercase | lowercase | capitalize' },
  isHighlighted:        { type: 'boolean', description: 'Draw a background highlight behind the text' },
};

export const TEMPLATE_TOOLS = [
  {
    functionDeclarations: [
      // ── Color ──────────────────────────────────────────────────────────────
      {
        name: 'update_color',
        description:
          'Update one or more color slots in the credits template. ' +
          'Targets: background, entryName, characterName, roleTitle, departmentHeader, accent. ' +
          'Use for requests like "make the role text red", "change the background to dark blue", ' +
          '"set department headers to gold".',
        parameters: {
          type: 'object',
          properties: {
            target: {
              type: 'string',
              description:
                'Which color slot to update: ' +
                '"background" | "entryName" | "characterName" | "roleTitle" | "departmentHeader" | "accent"',
            },
            color: {
              type: 'string',
              description: 'Hex color code (e.g. #FF0000, #FFD700)',
            },
            reason: {
              type: 'string',
              description: 'Brief cinematic justification for the color choice',
            },
          },
          required: ['target', 'color'],
        },
      },

      // ── Font ───────────────────────────────────────────────────────────────
      {
        name: 'update_font',
        description:
          'Update font properties for one text element in the credits template. ' +
          'Targets: departmentHeader, roleTitle, entryName, characterName. ' +
          'Only supply the fields you want to change — omitted fields are preserved. ' +
          'Use for requests like "make role titles italic", "change entry names to Roboto", ' +
          '"increase department header size", "add a wavy underline to role titles".',
        parameters: {
          type: 'object',
          properties: {
            target: {
              type: 'string',
              description:
                'Which font slot to update: ' +
                '"departmentHeader" | "roleTitle" | "entryName" | "characterName"',
            },
            family:             fontProperties('roleTitle').family,
            size:               { type: 'number', description: 'Font size in pixels for 1080p (see target ranges: departmentHeader 52–64, roleTitle 38–46, entryName 34–42, characterName 30–38)' },
            weight:             fontProperties('roleTitle').weight,
            style:              fontProperties('roleTitle').style,
            decoration:         fontProperties('roleTitle').decoration,
            decorationStyle:    fontProperties('roleTitle').decorationStyle,
            decorationColor:    fontProperties('roleTitle').decorationColor,
            decorationThickness:fontProperties('roleTitle').decorationThickness,
          },
          required: ['target'],
        },
      },

      // ── Spacing ────────────────────────────────────────────────────────────
      {
        name: 'update_spacing',
        description:
          'Update one or more spacing values in the credits template. ' +
          'Only supply the fields you want to change — omitted fields are preserved. ' +
          'Use for requests like "add more space between departments", "tighten entry gaps", ' +
          '"increase top padding", "reduce line height".',
        parameters: {
          type: 'object',
          properties: {
            lineHeight:    { type: 'number', description: 'Pixels between individual name entries (54–72)' },
            departmentGap: { type: 'number', description: 'Pixels of blank space before each department header' },
            roleGap:       { type: 'number', description: 'Pixels of blank space before each role title (50–80)' },
            entryGap:      { type: 'number', description: 'Pixels between entries within the same role (16–28)' },
            titleEntryGap: { type: 'number', description: 'Pixels between the role title and its entries block (20–32)' },
            topPadding:    { type: 'number', description: 'Pixels of blank lead-in before the first credit' },
            bottomPadding: { type: 'number', description: 'Pixels of blank trail-out after the last credit' },
          },
        },
      },

      // ── Layout ─────────────────────────────────────────────────────────────
      {
        name: 'update_layout',
        description:
          'Update layout and scroll settings in the credits template. ' +
          'Only supply the fields you want to change — omitted fields are preserved. ' +
          'Use for requests like "make it scroll faster", "switch to two columns", ' +
          '"change to 60fps", "put character names on the left".',
        parameters: {
          type: 'object',
          properties: {
            columns:             { type: 'number', description: '1 | 2 | 3 — number of credit columns' },
            scrollSpeed:         { type: 'number', description: 'Pixels per second the credits scroll (50–200)' },
            fps:                 { type: 'number', description: '30 | 60 — frames per second' },
            characterPosition:   { type: 'string', description: '"left" | "right" — side the character name appears relative to the actor name' },
            roleTitlePosition:   { type: 'string', description: '"top" | "left" — "top" places role title above its entries; "left" puts it in a side column' },
            roleTitleColumnWidth:{ type: 'number', description: 'Width % of the left title column when roleTitlePosition is "left" (default 33)' },
          },
        },
      },

      // ── Credit mutations ───────────────────────────────────────────────────
      {
        name: 'add_credit_role',
        description:
          'Add a new role to a department in the credits table. Creates the department if it does not exist. ' +
          'Use for prompts like "add a Sound Design role", "create a VFX Supervisor role in Post Production".',
        parameters: {
          type: 'object',
          properties: {
            departmentName: { type: 'string', description: 'Department to add the role to (e.g. "Sound", "Post Production"). Must match or be close to an existing department name, or a new name if creating one.' },
            roleTitle:      { type: 'string', description: 'Title of the new role (e.g. "Sound Design", "VFX Supervisor")' },
            layoutType:     { type: 'string', description: '"block" (entries stacked below title) | "inline" (entries on same line as title). Defaults to "block".' },
          },
          required: ['departmentName', 'roleTitle'],
        },
      },
      {
        name: 'add_credit_entry',
        description:
          'Add a person (entry) to a role in the credits table. Creates the department and/or role if they do not exist. ' +
          'Use for prompts like "add Karthik to Cast with character name Guna", ' +
          '"add Varun to Sound Design", "add Emma Stone as Director".',
        parameters: {
          type: 'object',
          properties: {
            departmentName: { type: 'string', description: 'Department name (e.g. "Cast", "Sound", "Direction"). Use existing department names from the CREDIT ROLES & ENTRIES context where possible.' },
            roleTitle:      { type: 'string', description: 'Role title within the department (e.g. "Actor", "Sound Design", "Director"). Use existing role titles from context where possible.' },
            entryName:      { type: 'string', description: 'Full name of the person to add (e.g. "Karthik", "Christopher Nolan")' },
            characterName:  { type: 'string', description: 'Character name played by this person (for cast entries only, e.g. "Guna")' },
          },
          required: ['departmentName', 'roleTitle', 'entryName'],
        },
      },

      // ── Element-level style overrides ─────────────────────────────────────
      {
        name: 'update_role_style',
        description:
          'Apply a style override to a specific role by its title (e.g. "Director", "Producer"). ' +
          'Only supply the style fields you want to change — all are optional except roleTitle. ' +
          'Use for prompts like "make the Director role red", "italicise Producers", ' +
          '"underline the Editor title".',
        parameters: {
          type: 'object',
          properties: {
            roleTitle: { type: 'string', description: 'Exact or approximate role title from the credits (e.g. "Director of Photography")' },
            ...STYLE_OVERRIDE_PROPERTIES,
          },
          required: ['roleTitle'],
        },
      },
      {
        name: 'update_entry_style',
        description:
          'Apply a style override to a specific credit entry by the person\'s name (e.g. "Christopher Nolan"). ' +
          'Only supply the style fields you want to change — all are optional except entryName. ' +
          'Use for prompts like "highlight John Smith", "make Christopher Nolan gold", ' +
          '"bold the name Emma Stone".',
        parameters: {
          type: 'object',
          properties: {
            entryName: { type: 'string', description: 'Exact or approximate name of the person in the credits' },
            ...STYLE_OVERRIDE_PROPERTIES,
          },
          required: ['entryName'],
        },
      },

      // ── Free element ───────────────────────────────────────────────────────
      {
        name: 'add_free_element',
        description:
          'Place a retrieved media asset (logo, divider, overlay, animation) onto the credits canvas. ' +
          'Use when the user asks to add or insert a visual element by name or style.',
        parameters: {
          type: 'object',
          properties: {
            assetId:           { type: 'string', description: 'The _id of the FreeElementAsset to place (from AVAILABLE ASSETS context)' },
            x:                 { type: 'number', description: 'Horizontal position in pixels (0–1920)' },
            y:                 { type: 'number', description: 'Vertical position in pixels (0–1080)' },
            width:             { type: 'number', description: 'Element width in pixels' },
            height:            { type: 'number', description: 'Element height in pixels' },
            fixed:             { type: 'boolean', description: 'true = pinned to canvas; false = scrolls with credits' },
            startTime:         { type: 'number', description: 'Seconds from video start when element appears' },
            durationInSeconds: { type: 'number', description: 'How long the element is visible' },
          },
          required: ['assetId', 'x', 'y', 'width', 'height'],
        },
      },

      // ── Full template ──────────────────────────────────────────────────────
      {
        name: 'apply_template',
        description: 'Generate and apply a complete cinematic credits template. Use when the user asks for a full style overhaul or a new genre-specific look.',
        parameters: {
          type: 'object',
          properties: {
            name:        { type: 'string', description: 'Template name' },
            description: { type: 'string' },
            genre:       { type: 'string' },
            colors: {
              type: 'object',
              properties: {
                background:      { type: 'string' },
                entryName:       { type: 'string' },
                characterName:   { type: 'string' },
                roleTitle:       { type: 'string' },
                departmentHeader:{ type: 'string' },
                accent:          { type: 'string' },
              },
              required: ['background', 'entryName', 'characterName', 'roleTitle', 'departmentHeader'],
            },
            fonts: {
              type: 'object',
              properties: {
                departmentHeader: { type: 'object', properties: fontProperties('departmentHeader'), required: ['family', 'size', 'weight', 'style'] },
                roleTitle:        { type: 'object', properties: fontProperties('roleTitle'),        required: ['family', 'size', 'weight', 'style'] },
                entryName:        { type: 'object', properties: fontProperties('entryName'),        required: ['family', 'size', 'weight', 'style'] },
                characterName:    { type: 'object', properties: fontProperties('characterName'),    required: ['family', 'size', 'weight', 'style'] },
              },
            },
            spacing: {
              type: 'object',
              properties: {
                lineHeight:     { type: 'number' },
                departmentGap:  { type: 'number' },
                roleGap:        { type: 'number' },
                entryGap:       { type: 'number' },
                titleEntryGap:  { type: 'number' },
                topPadding:     { type: 'number' },
                bottomPadding:  { type: 'number' },
              },
            },
            layout: {
              type: 'object',
              properties: {
                scrollSpeed:        { type: 'number' },
                columns:            { type: 'number' },
                fps:                { type: 'number' },
                characterPosition:  { type: 'string', description: 'left | right' },
                roleTitlePosition:  { type: 'string', description: 'top | left' },
                resolution: {
                  type: 'object',
                  properties: {
                    width:  { type: 'number' },
                    height: { type: 'number' },
                  },
                },
              },
            },
          },
          required: ['name', 'colors', 'fonts'],
        },
      },
    ],
  },
];
