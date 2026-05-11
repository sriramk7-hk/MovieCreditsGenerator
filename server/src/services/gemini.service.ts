import { GoogleGenerativeAI, GenerativeModel } from '@google/generative-ai';
import { CreditSchema, ConsistencyWarning } from '../types/credit.types';
import { TemplateObject } from '../types/template.types';
import { v4 as uuidv4 } from 'uuid';

const PARSE_SYSTEM_PROMPT = `
You are an expert movie credits data extractor. Parse the provided raw text into a structured JSON format.

Rules:
1. Identify DEPARTMENTS (e.g., "Direction", "Production", "Camera", "Sound", "Visual Effects", "Music", "Post Production")
2. Within each department, identify ROLES (e.g., "Director", "Producer", "Director of Photography")
3. Within each role, identify NAMES of individuals and their optional CHARACTER NAMES (if applicable, e.g., "as Batman" -> characterName: "Batman")
4. Assign sequential "order" numbers to departments and roles
5. Generate unique IDs in format: dept-XX, role-XX-YY, entry-XX-YY-ZZ
6. Flag potential spelling duplicates (same name spelled differently) in consistencyWarnings
7. Return ONLY valid JSON matching the CreditSchema, no prose

Output format:
{
  "projectName": "string",
  "departments": [
    {
      "id": "dept-01",
      "name": "Department Name",
      "order": 1,
      "roles": [
        {
          "id": "role-01-01",
          "title": "Role Title",
          "order": 1,
          "entries": [
            { "id": "entry-01-01-01", "name": "Full Name", "characterName": "optional character name", "note": "optional note" }
          ]
        }
      ]
    }
  ],
  "consistencyWarnings": []
}
`;

const TEMPLATE_SYSTEM_PROMPT = `
You are a cinematographic design assistant. When asked to create a credits template, you must call the "apply_template" function with a valid TemplateObject JSON.

Always respond with a function call - never plain text.

All credits render as a vertical scroll. Focus on colors, fonts, and scrollSpeed (50–100) to match the genre mood.

Base fonts and colors on the genre/mood described.
- Horror: #000000 bg, blood red headers (#8B0000), ghostly white text.
- Romance: dark rose bg (#1a0a0f), gold headers, soft cream text.
- Sci-Fi: deep navy bg, cyan headers (#00FFFF), white text.
- Classic: pure black bg, gold headers (#FFD700), white text.

RESOLUTION & FONT SIZES (1920×1080 canvas — always use these ranges):
- departmentHeader.size: 52–64 (large, bold section title)
- roleTitle.size: 38–46 (medium, italic job title)
- entryName.size: 34–42 (readable name text)
- characterName.size: 30–38 (slightly smaller, supporting text)

TEXT DECORATION (optional, use sparingly for stylistic effect):
- decoration: 'none' | 'underline' | 'line-through'
- decorationStyle: 'solid' | 'dashed' | 'dotted' | 'wavy' | 'double'
- decorationColor: any hex color (defaults to the font color if omitted)
- Only apply decoration when it strongly fits the genre (e.g. wavy underline for horror, solid underline for vintage)

LAYOUT OPTIONS:
- characterPosition: 'left' | 'right' — whether character/role name appears left or right of the actor name (default 'right')
- roleTitlePosition: 'top' | 'left' — 'top' places role title above its entries; 'left' places it in a side column (default 'top')

SPACING (in pixels, 1080p):
- lineHeight: 54–72
- departmentGap: 0
- roleGap: 50–80
- entryGap: 16–28
- titleEntryGap: 20–32
`;

export class GeminiService {
  private model: GenerativeModel | null = null;

  private getModel(): GenerativeModel {
    if (this.model) return this.model;

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'your_gemini_api_key_here') {
      throw new Error('GEMINI_API_KEY is not configured or is a placeholder');
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const modelName = process.env.GEMINI_MODEL as string;
    this.model = genAI.getGenerativeModel({ model: modelName });
    return this.model;
  }

  /**
   * Parse raw text extracted from PDF/Excel into a CreditSchema JSON.
   */
  async parseCreditsFromText(rawText: string, projectName?: string): Promise<CreditSchema & { projectName: string }> {
    const model = this.getModel();

    const prompt = `${PARSE_SYSTEM_PROMPT}\n\nProject Name (if known): ${projectName ?? 'Unknown'}\n\nRaw Credits Text:\n${rawText}`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    // Extract JSON from response (model may wrap in markdown code blocks or add prose)
    let jsonString = '';
    const codeBlockMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)```/);

    if (codeBlockMatch) {
      jsonString = codeBlockMatch[1].trim();
    } else {
      // Fallback: Find the first '{' and the last '}'
      const start = responseText.indexOf('{');
      const end = responseText.lastIndexOf('}');
      if (start !== -1 && end !== -1 && end > start) {
        jsonString = responseText.substring(start, end + 1).trim();
      } else {
        jsonString = responseText.trim();
      }
    }

    let parsed: Partial<CreditSchema> & { projectName?: string };
    try {
      parsed = JSON.parse(jsonString) as Partial<CreditSchema> & { projectName?: string };
    } catch (e: any) {
      console.error('Failed to parse JSON from Gemini:', jsonString);
      throw new Error(`AI returned malformed data: ${e.message}`);
    }

    // Compute totalEntries
    const totalEntries =
      parsed.departments?.reduce(
        (total, dept) =>
          total + dept.roles.reduce((roleTotal, role) => roleTotal + role.entries.length, 0),
        0
      ) ?? 0;

    return {
      id: uuidv4(),
      projectName: parsed.projectName ?? projectName ?? 'Untitled Project',
      departments: parsed.departments ?? [],
      totalEntries,
      status: 'completed',
      consistencyWarnings: parsed.consistencyWarnings ?? [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    } as CreditSchema & { projectName: string };
  }

  /**
   * Generate a TemplateObject from a natural language description (Director's Assistant).
   */
  async generateTemplate(userPrompt: string): Promise<Partial<TemplateObject>> {
    const model = this.getModel();

    const tools = [
      {
        functionDeclarations: [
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
                    characterPosition: { type: 'string', description: 'left | right — position of character name relative to actor name' },
                    roleTitlePosition: { type: 'string', description: 'top | left — top places role title above entries; left places it in a side column' },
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

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: `${TEMPLATE_SYSTEM_PROMPT}\n\nUser request: "${userPrompt}"` }] }],
      tools: tools as Parameters<GenerativeModel['generateContent']>[0] extends { tools?: infer T } ? T : never,
    });

    const response = result.response;
    const functionCall = response.candidates?.[0]?.content?.parts?.[0]?.functionCall;

    if (!functionCall) {
      throw new Error('AI did not return a valid template function call');
    }

    return functionCall.args as Partial<TemplateObject>;
  }

  /**
   * Run AI consistency check on an existing CreditSchema.
   */
  async runConsistencyCheck(schema: CreditSchema): Promise<ConsistencyWarning[]> {
    const entries = schema.departments.flatMap((dept) =>
      dept.roles.flatMap((role) => role.entries.map((e) => ({ id: (e as any)._id?.toString() || e.id || '', name: e.name })))
    );

    // Map used to resolve names back to IDs after AI returns name-based entryIds
    const nameToId = new Map<string, string>(entries.map((e) => [e.name, e.id]));
    const allNames = entries.map((e) => e.name);

    const prompt = `
      Analyze the following list of names from a movie credits list. Find:
      1. Possible spelling variations of the same person (e.g., "John Smith" vs "Jon Smith")
      2. Exact duplicates across different departments
      3. Unusual formatting (e.g., all caps names mixed with normal casing)

      Names: ${JSON.stringify(allNames)}

      Return a JSON array of ConsistencyWarning objects:
      [{ "type": "spelling"|"duplicate"|"formatting", "message": "...", "entryIds": ["name1", "name2"], "suggestion": "..." }]
      Return empty array [] if no issues found.
    `;

    const model = this.getModel();

    const result = await model.generateContent(prompt);
    const text = result.response.text();

    const start = text.indexOf('[');
    const end = text.lastIndexOf(']');

    if (start === -1 || end === -1 || end < start) return [];

    const jsonString = text.substring(start, end + 1).trim();
    try {
      const raw = JSON.parse(jsonString) as Array<{ type: string; message: string; entryIds: string[]; suggestion?: string }>;
      // Resolve name-based entryIds to actual MongoDB ObjectId strings
      return raw.map((w) => ({
        ...w,
        entryIds: (w.entryIds ?? [])
          .map((nameOrId) => nameToId.get(nameOrId) ?? nameToId.get(nameOrId.trim()) ?? nameOrId)
          .filter((id) => /^[a-f0-9]{24}$/i.test(id)), // keep only valid ObjectId strings
      })) as ConsistencyWarning[];
    } catch (e) {
      console.error('Failed to parse consistency warnings JSON:', jsonString);
      return [];
    }
  }
}

export const geminiService = new GeminiService();
