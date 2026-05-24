import { StateGraph, END } from '@langchain/langgraph';
import { IngestionAnnotation, type CreditDoc, type ConsistencyWarning } from '../states';
import { geminiService } from '../../gemini.service';

// ── Nodes ─────────────────────────────────────────────────────────────────────

async function parseNode(state: typeof IngestionAnnotation.State) {
  const parsed = await geminiService.parseCreditsFromText(state.rawText, state.projectName);
  return { parsedSchema: parsed as unknown as CreditDoc };
}

async function consistencyCheckNode(state: typeof IngestionAnnotation.State) {
  if (state.plan !== 'pro' || !state.parsedSchema) return {};
  const warnings = await geminiService.runConsistencyCheck(state.parsedSchema as any) as ConsistencyWarning[];
  return { warnings };
}

// ── Graph ─────────────────────────────────────────────────────────────────────

const graph = new StateGraph(IngestionAnnotation)
  .addNode('parse',              parseNode)
  .addNode('consistency_check',  consistencyCheckNode)
  .addEdge('__start__',          'parse')
  .addEdge('parse',              'consistency_check')
  .addEdge('consistency_check',  END);

const runnable = graph.compile();

// ── Public API ────────────────────────────────────────────────────────────────

export async function runIngestionAgent(params: {
  rawText:     string;
  creditId?:   string;
  projectId?:  string;
  projectName: string;
  plan:        string;
}): Promise<{ parsedSchema: CreditDoc; warnings: ConsistencyWarning[] }> {
  const result = await runnable.invoke({
    rawText:     params.rawText,
    creditId:    params.creditId ?? '',
    projectId:   params.projectId ?? '',
    projectName: params.projectName,
    plan:        params.plan,
  });

  if (!result.parsedSchema) throw new Error('Ingestion agent: parse node returned no schema');

  return {
    parsedSchema: result.parsedSchema,
    warnings:     result.warnings ?? [],
  };
}
