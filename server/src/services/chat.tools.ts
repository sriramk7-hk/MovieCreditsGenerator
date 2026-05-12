/**
 * Gemini function declarations for the Director's Assistant chat agent.
 * Kept separate for modularity — import into gemini.service.ts and future agents.
 *
 * All declarations live in a single functionDeclarations array so Gemini can
 * pick the most appropriate action for any given user message.
 */

export const TEMPLATE_TOOLS = [
  {
    functionDeclarations: [
      {
        name: 'set_role_title_color',
        description: 'Update the role title font color in the current video template. Use this for targeted color change requests like "make the role text red" or "change role color to blue".',
        parameters: {
          type: 'object',
          properties: {
            color: {
              type: 'string',
              description: 'Hex color code for the role title text (e.g., #FF0000 for red, #4AF0C0 for teal)',
            },
            reason: {
              type: 'string',
              description: 'Brief explanation of the color choice and its cinematic intent',
            },
          },
          required: ['color'],
        },
      },
      {
        name: 'apply_template',
        description: 'Apply a generated cinematic credits template',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string', description: 'Template name' },
            description: { type: 'string' },
            genre: { type: 'string' },
            colors: {
              type: 'object',
              properties: {
                background: { type: 'string' },
                entryName: { type: 'string' },
                characterName: { type: 'string' },
                roleTitle: { type: 'string' },
                departmentHeader: { type: 'string' },
                accent: { type: 'string' },
              },
              required: ['background', 'entryName', 'characterName', 'roleTitle', 'departmentHeader'],
            },
            fonts: {
              type: 'object',
              properties: {
                departmentHeader: {
                  type: 'object',
                  properties: {
                    family: { type: 'string' },
                    size: { type: 'number', description: 'Font size in pixels for 1080p canvas (52–64)' },
                    weight: { type: 'number' },
                    style: { type: 'string' },
                    decoration: { type: 'string', description: 'none | underline | line-through' },
                    decorationStyle: { type: 'string', description: 'solid | dashed | dotted | wavy | double' },
                    decorationColor: { type: 'string', description: 'Hex color for the decoration line' },
                  },
                  required: ['family', 'size', 'weight', 'style'],
                },
                roleTitle: {
                  type: 'object',
                  properties: {
                    family: { type: 'string' },
                    size: { type: 'number', description: 'Font size in pixels for 1080p canvas (38–46)' },
                    weight: { type: 'number' },
                    style: { type: 'string' },
                    decoration: { type: 'string', description: 'none | underline | line-through' },
                    decorationStyle: { type: 'string', description: 'solid | dashed | dotted | wavy | double' },
                    decorationColor: { type: 'string', description: 'Hex color for the decoration line' },
                  },
                  required: ['family', 'size', 'weight', 'style'],
                },
                entryName: {
                  type: 'object',
                  properties: {
                    family: { type: 'string' },
                    size: { type: 'number', description: 'Font size in pixels for 1080p canvas (34–42)' },
                    weight: { type: 'number' },
                    style: { type: 'string' },
                    decoration: { type: 'string', description: 'none | underline | line-through' },
                    decorationStyle: { type: 'string', description: 'solid | dashed | dotted | wavy | double' },
                    decorationColor: { type: 'string', description: 'Hex color for the decoration line' },
                  },
                  required: ['family', 'size', 'weight', 'style'],
                },
                characterName: {
                  type: 'object',
                  properties: {
                    family: { type: 'string' },
                    size: { type: 'number', description: 'Font size in pixels for 1080p canvas (30–38)' },
                    weight: { type: 'number' },
                    style: { type: 'string' },
                    decoration: { type: 'string', description: 'none | underline | line-through' },
                    decorationStyle: { type: 'string', description: 'solid | dashed | dotted | wavy | double' },
                    decorationColor: { type: 'string', description: 'Hex color for the decoration line' },
                  },
                  required: ['family', 'size', 'weight', 'style'],
                },
              },
            },
            spacing: {
              type: 'object',
              properties: {
                lineHeight: { type: 'number' },
                departmentGap: { type: 'number' },
                roleGap: { type: 'number' },
                entryGap: { type: 'number' },
                titleEntryGap: { type: 'number' },
                topPadding: { type: 'number' },
                bottomPadding: { type: 'number' },
              },
            },
            layout: {
              type: 'object',
              properties: {
                scrollSpeed: { type: 'number' },
                columns: { type: 'number' },
                fps: { type: 'number' },
                characterPosition: { type: 'string', description: 'left | right' },
                roleTitlePosition: { type: 'string', description: 'top | left' },
                resolution: {
                  type: 'object',
                  properties: {
                    width: { type: 'number' },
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
