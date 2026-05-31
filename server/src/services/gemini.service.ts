import { GoogleGenerativeAI, GenerativeModel } from '@google/generative-ai';
import { CreditSchema, ConsistencyWarning } from '../types/credit.types';
import { TemplateObject } from '../types/template.types';
import { v4 as uuidv4 } from 'uuid';
import { TEMPLATE_TOOLS } from './chat.tools';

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
- textDecoration: 'none' | 'underline' | 'line-through'
- textDecorationStyle: 'solid' | 'dashed' | 'dotted' | 'wavy' | 'double'
- textDecorationColor: any hex color (defaults to the font color if omitted)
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
          total + dept.roles.reduce((roleTotal, role: any) => roleTotal + role.entries.length, 0),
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
   * Accepts optional conversation history for multi-turn refinement.
   */
  async generateTemplate(
    userPrompt: string,
    history: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = []
  ): Promise<{ template: Partial<TemplateObject>; tokensUsed: number }> {
    const model = this.getModel();

    const isFirstTurn = history.length === 0;
    const contents = [
      ...history,
      {
        role: 'user',
        parts: [{ text: isFirstTurn ? `${TEMPLATE_SYSTEM_PROMPT}\n\nUser request: "${userPrompt}"` : userPrompt }],
      },
    ];

    const result = await model.generateContent({
      contents,
      tools: TEMPLATE_TOOLS as Parameters<GenerativeModel['generateContent']>[0] extends { tools?: infer T } ? T : never,
    });

    const response = result.response;
    const functionCall = response.candidates?.[0]?.content?.parts?.[0]?.functionCall;

    if (!functionCall) {
      throw new Error('AI did not return a valid template function call');
    }

    const tokensUsed = response.usageMetadata?.totalTokenCount ?? 0;
    return { template: functionCall.args as Partial<TemplateObject>, tokensUsed };
  }

  /**
   * Generic chat action dispatcher — picks the best tool for the user's request.
   * Returns the raw function call so the controller can route on toolName.
   */
  async executeChatAction(
    userPrompt: string,
    history: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = []
  ): Promise<{ toolName: string; args: Record<string, any>; tokensUsed: number }> {
    const model = this.getModel();

    const isFirstTurn = history.length === 0;
    const contents = [
      ...history,
      {
        role: 'user',
        parts: [{ text: isFirstTurn ? `${TEMPLATE_SYSTEM_PROMPT}\n\nUser request: "${userPrompt}"` : userPrompt }],
      },
    ];

    const result = await model.generateContent({
      contents,
      tools: TEMPLATE_TOOLS as Parameters<GenerativeModel['generateContent']>[0] extends { tools?: infer T } ? T : never,
    });

    const response = result.response;
    const functionCall = response.candidates?.[0]?.content?.parts?.[0]?.functionCall;

    if (!functionCall) {
      throw new Error('AI did not return a valid function call');
    }

    const tokensUsed = response.usageMetadata?.totalTokenCount ?? 0;
    return { toolName: functionCall.name, args: functionCall.args as Record<string, any>, tokensUsed };
  }

  /**
   * Run AI consistency check on an existing CreditSchema.
   */
  async runConsistencyCheck(schema: CreditSchema): Promise<ConsistencyWarning[]> {
    const entries = schema.departments.flatMap((dept) =>
      dept.roles.flatMap((role: any) => role.entries.map((e: any) => ({ id: (e as any)._id?.toString() || e.id || '', name: e.name })))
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

  /**
   * Planning agent: given a user prompt, returns an ordered list of tool calls to execute.
   * Uses plain text generation (no function calling) and parses the JSON array response.
   * Falls back to executeChatAction (single-tool) if planning fails or returns empty.
   */
  async planActions(
    userPrompt: string,
    history: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
    contextBlock: string,
  ): Promise<{ actions: Array<{ toolName: string; args: Record<string, any> }>; tokensUsed: number }> {
    const PLANNING_PROMPT = `You are a planning agent for a movie credits editor.
          Given a user request, return ONLY a JSON array of tool calls to execute IN ORDER — no prose, no explanation.
          Maximum 5 actions. Do not execute them — only plan.

          Rules:
          - Return ONLY valid JSON: [{"toolName":"...","args":{...}}, ...]
          - Available tools: update_color, update_font, update_spacing, update_layout,
            update_role_style, update_entry_style, apply_text_effect,
            add_credit_role, add_credit_entry, add_free_element, apply_template
          - gradient and stroke effectTypes cannot target the same element in one plan
          - Use targetName values from the CREDIT ROLES & ENTRIES context below`;

    const model = this.getModel();
    const result = await model.generateContent({
      contents: [
        ...history,
        {
          role: 'user' as const,
          parts: [{
            text: `${PLANNING_PROMPT}\n\n${contextBlock}\n\nUser request: "${userPrompt}"\n\nReturn only the JSON array.`,
          }],
        },
      ],
    });

    const text = result.response.candidates?.[0]?.content?.parts?.[0]?.text ?? '[]';
    const tokensUsed = result.response.usageMetadata?.totalTokenCount ?? 0;

    // Extract JSON array — model may wrap it in ```json ... ```
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      try {
        const actions = JSON.parse(jsonMatch[0]) as Array<{ toolName: string; args: Record<string, any> }>;
        if (actions.length > 0) return { actions, tokensUsed };
      } catch {
        // fall through to single-tool fallback
      }
    }

    // Fallback: single-tool path via function calling.
    // Inject contextBlock into the prompt so the tool-picker has full context.
    const augmented = contextBlock ? `${userPrompt}\n\n${contextBlock}` : userPrompt;
    const single = await this.executeChatAction(augmented, history);
    return {
      actions: [{ toolName: single.toolName, args: single.args }],
      tokensUsed: tokensUsed + single.tokensUsed,
    };
  }
}

export const geminiService = new GeminiService();
