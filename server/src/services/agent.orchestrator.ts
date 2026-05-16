import { GeminiService } from './gemini.service';
import { validateToolCall } from './feasibility.validator';

export interface PlannedAction {
  toolName: string;
  args: Record<string, any>;
}

export interface HumanInputContext {
  reason: string;
  failedAction: PlannedAction;
  options: Array<{ label: string; description: string }>;
  suggestion?: Record<string, any>;
}

export interface OrchestratorResult {
  success: boolean;
  results: any[];
  requiresHumanInput?: boolean;
  humanInputContext?: HumanInputContext;
  totalTokensUsed: number;
}

type ActionHandler = (args: Record<string, any>, ctx: any) => Promise<any>;

export class AgentOrchestrator {
  constructor(private gemini: GeminiService) {}

  async run(
    prompt: string,
    history: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
    contextBlock: string,
    ctx: any,
    handlers: Record<string, ActionHandler>,
  ): Promise<OrchestratorResult> {
    const { actions, tokensUsed: planTokens } = await this.gemini.planActions(
      prompt,
      history,
      contextBlock,
    );

    console.log("PLANNING AGENT", actions)

    const results: any[] = [];
    let totalTokensUsed = planTokens;

    for (const action of actions) {
      // Feasibility check before any DB mutation
      const validation = validateToolCall(action.toolName, action.args);

      if (!validation.feasible) {
        return {
          success: false,
          results,
          requiresHumanInput: true,
          humanInputContext: {
            reason: validation.reason!,
            failedAction: action,
            options: [
              ...(validation.suggestion
                ? [{
                    label: 'Apply with adjusted parameters',
                    description: `Suggested values: ${JSON.stringify(validation.suggestion)}`,
                  }]
                : []),
              { label: 'Skip this effect', description: 'Continue without applying this specific change' },
              { label: 'Cancel all changes', description: 'Keep the current state unchanged' },
            ],
            suggestion: validation.suggestion,
          },
          totalTokensUsed,
        };
      }

      // Execute handler
      try {
        const handler = handlers[action.toolName];
        if (!handler) throw new Error(`Unknown tool: "${action.toolName}"`);
        const result = await handler(action.args, ctx);
        results.push(result);
      } catch (err) {
        return {
          success: false,
          results,
          requiresHumanInput: true,
          humanInputContext: {
            reason: err instanceof Error ? err.message : 'An unexpected error occurred during execution',
            failedAction: action,
            options: [
              { label: 'Try a different approach', description: 'Rephrase your request and try again' },
              { label: 'Skip this step', description: 'Continue with any remaining planned changes' },
              { label: 'Cancel all changes', description: 'Keep the current state unchanged' },
            ],
          },
          totalTokensUsed,
        };
      }
    }

    return { success: true, results, totalTokensUsed };
  }
}
