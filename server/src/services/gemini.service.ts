import { GoogleGenerativeAI, GenerativeModel } from '@google/generative-ai';
import { CreditSchema, ConsistencyWarning } from '../types/credit.types';
import { TemplateObject } from '../types/template.types';
import { v4 as uuidv4 } from 'uuid';

const PARSE_SYSTEM_PROMPT = `
You are an expert movie credits data extractor. Parse the provided raw text into a structured JSON format.

Rules:
1. Identify DEPARTMENTS (e.g., "Direction", "Production", "Camera", "Sound", "Visual Effects", "Music", "Post Production")
2. Within each department, identify ROLES (e.g., "Director", "Producer", "Director of Photography")
3. Within each role, identify NAMES of individuals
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
            { "id": "entry-01-01-01", "name": "Full Name", "note": "optional note" }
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

Always respond with a function call - never plain text. Base fonts and colors on the genre/mood described.
Common genre palettes:
- Horror: #000000 bg, blood red headers (#8B0000), ghostly white text
- Romance: dark rose bg (#1a0a0f), gold headers, soft cream text
- Sci-Fi: deep navy bg, cyan headers (#00FFFF), white text
- Classic: pure black bg, gold headers (#FFD700), white text
`;

export class GeminiService {
  private model: GenerativeModel | null = null;

  private getModel(): GenerativeModel {
    if (this.model) return this.model;

    const apiKey = process.env.GEMINI_API_KEY;
    console.log("API KEY", apiKey);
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
  async parseCreditsFromText(rawText: string, projectName?: string): Promise<CreditSchema> {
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

    let parsed: Partial<CreditSchema>;
    try {
      parsed = JSON.parse(jsonString) as Partial<CreditSchema>;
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
    };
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
                    roleTitle: { type: 'string' },
                    departmentHeader: { type: 'string' },
                    accent: { type: 'string' },
                  },
                  required: ['background', 'entryName', 'roleTitle', 'departmentHeader'],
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
                    scrollSpeed: { type: 'number' },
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
    const allNames = schema.departments
      .flatMap((dept) => dept.roles.flatMap((role) => role.entries.map((e) => ({ id: e.id, name: e.name }))))
      .map((e) => e.name);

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
      return JSON.parse(jsonString) as ConsistencyWarning[];
    } catch (e) {
      console.error('Failed to parse consistency warnings JSON:', jsonString);
      return [];
    }
  }
}

export const geminiService = new GeminiService();
