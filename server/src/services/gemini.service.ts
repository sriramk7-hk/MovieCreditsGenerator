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

LAYOUT TYPES:
1. "scroll": Classic vertical moving credits. Focus on scrollSpeed (50-100) and readability.
2. "title-cards": Names appear one by one. Focus on secondsPerCard (2.5-4.0) and animationType ('fade', 'zoom'). Perfect for Main Cast.
3. "split-screen": Credits on one side, placeholder on other.
4. "kinetic": High-energy animated typography.

Base fonts and colors on the genre/mood described.
- Horror: #000000 bg, blood red headers (#8B0000), ghostly white text. Use "kinetic" or "scroll".
- Romance: dark rose bg (#1a0a0f), gold headers, soft cream text. Use "title-cards" or "scroll".
- Sci-Fi: deep navy bg, cyan headers (#00FFFF), white text. Use "kinetic".
- Classic: pure black bg, gold headers (#FFD700), white text. Use "scroll".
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
  async generateTemplate(userPrompt: string, preferredLayoutType?: string): Promise<Partial<TemplateObject>> {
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
                      properties: { family: { type: 'string' }, weight: { type: 'number' }, style: { type: 'string' } },
                    },
                    roleTitle: {
                      type: 'object',
                      properties: { family: { type: 'string' }, weight: { type: 'number' }, style: { type: 'string' } },
                    },
                    entryName: {
                      type: 'object',
                      properties: { family: { type: 'string' }, weight: { type: 'number' }, style: { type: 'string' } },
                    },
                    characterName: {
                      type: 'object',
                      properties: { family: { type: 'string' }, weight: { type: 'number' }, style: { type: 'string' } },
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
                    topPadding: { type: 'number' },
                    bottomPadding: { type: 'number' },
                  },
                },
                layout: {
                  type: 'object',
                  properties: {
                    layoutType: { type: 'string', enum: ['scroll', 'title-cards', 'split-screen', 'kinetic'] },
                    scrollSpeed: { type: 'number' },
                    secondsPerCard: { type: 'number' },
                    animationType: { type: 'string', enum: ['fade', 'slide', 'zoom'] },
                    columns: { type: 'number' },
                  },
                },
              },
              required: ['name', 'colors', 'fonts'],
            },
          },
        ],
      },
    ];

    const typeContext = preferredLayoutType ? `The user specifically wants the "${preferredLayoutType}" format.` : "";

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: `${TEMPLATE_SYSTEM_PROMPT}\n\n${typeContext}\n\nUser request: "${userPrompt}"` }] }],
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
