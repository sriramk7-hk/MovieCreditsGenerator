import { Request, Response, NextFunction } from 'express';
import { ChatSessionModel } from '../models/ChatSession.model';
import { ProjectModel } from '../models/Project.model';
import { CreditModel } from '../models/Credit.model';
import { retrieveAssets } from '../services/embedding.service';
import { createError } from '../middleware/error.middleware';
import { ChatActionType } from '@shared/types/chat.types';
import { PROMPT_CATEGORY_KEYWORDS } from '../constants/mediaCategory';
import { runDirectorAgent } from '../services/agents/director-assistant-agent';
import type { ToolResult } from '../services/agents/director-assistant-agent/types';
import { getPlanFeatures } from '../config/plans.config';
import { getUserUsage, incrementUsage } from '../utils/entitlements';

// ── Session endpoints ─────────────────────────────────────────────────────────

export async function listSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const { projectId, videoId } = req.query as { projectId?: string; videoId?: string };
    if (!projectId || !videoId) throw createError('projectId and videoId are required', 400);

    const sessions = await ChatSessionModel.find(
      { projectId, videoId, userId },
      { messages: 0 },
    ).sort({ createdAt: -1 });

    res.json({ success: true, data: { sessions } });
  } catch (error) {
    next(error);
  }
}

export async function createSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { projectId, videoId, title } = req.body as { projectId?: string; videoId?: string; title?: string };
    if (!projectId || !videoId) throw createError('projectId and videoId are required', 400);

    const userId = (req as any).userId as string;
    const session = await ChatSessionModel.create({ projectId, videoId, userId, title: title ?? 'New conversation' });

    res.status(201).json({ success: true, data: { session } });
  } catch (error) {
    next(error);
  }
}

export async function getSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as any).userId as string;
    const session = await ChatSessionModel.findOne({ _id: req.params.sessionId, userId });
    if (!session) throw createError('Session not found', 404);
    res.json({ success: true, data: { session } });
  } catch (error) {
    next(error);
  }
}

// ── POST /chat/sessions/:sessionId/message ────────────────────────────────────

export async function sendMessage(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const sessionId = req.params.sessionId as string;
    const { prompt, projectId, videoId } = req.body as { prompt?: string; projectId?: string; videoId?: string };
    if (!prompt?.trim())        throw createError('prompt is required', 400);
    if (!projectId || !videoId) throw createError('projectId and videoId are required', 400);

    const userId = (req as any).userId as string;

    const [session, project] = await Promise.all([
      ChatSessionModel.findOne({ _id: sessionId, userId }),
      ProjectModel.findOne({ _id: projectId, userId }),
    ]);
    if (!session) throw createError('Session not found', 404);
    if (!project) throw createError('Project not found', 404);

    const video = (project.videos as any).id(videoId);
    if (!video) throw createError('Video not found', 404);
    const plan   = (req as any).plan   ?? 'free';

    // AI quota check — enforce monthly token limit
    const [limits, usage] = await Promise.all([
      Promise.resolve(getPlanFeatures(plan)),
      getUserUsage(userId),
    ]);
    if (usage.aiCreditsUsed >= limits.monthlyAiCreditsAllowed) {
      throw createError(
        `AI credits exhausted. You have used all ${limits.monthlyAiCreditsAllowed.toLocaleString()} tokens for this month.`,
        429,
      );
    }

    // Hybrid RAG: retrieve relevant assets and inject as context
    const lowerPrompt   = prompt.toLowerCase();
    const categoryFilter = Object.entries(PROMPT_CATEGORY_KEYWORDS).find(([kw]) => lowerPrompt.includes(kw))?.[1];
    const relevantAssets = await retrieveAssets(prompt, categoryFilter, 5).catch(() => []);

    // Load credit index for role/entry style override context
    const credit = project.creditId
      ? await CreditModel.findById(project.creditId, { departments: 1 }).lean()
      : null;
    const creditContext = credit
      ? credit.departments.map((d: any) => ({
          departmentName: d.name,
          roles: d.roles.map((r: any) => ({
            roleTitle: r.title,
            entries:   r.entries.map((e: any) => e.name),
          })),
        }))
      : [];

    // Build context block for the agent
    const contextBlock = [
      (project as any).directorBrief
        ? `DIRECTOR'S BRIEF (the user's original design intent — always honor this):\n${(project as any).directorBrief}`
        : '',
      relevantAssets.length > 0
        ? `AVAILABLE ASSETS (use assetId from these when calling add_free_element):\n${JSON.stringify(
            relevantAssets.map((a: any) => ({
              assetId: String(a._id), name: a.name, category: a.category, style: a.style, config: a.jsonConfig,
            })), null, 2)}`
        : '',
      creditContext.length > 0
        ? `CREDIT ROLES & ENTRIES (use exact roleTitle / entryName when calling update_role_style / update_entry_style / apply_text_effect):\n${JSON.stringify(creditContext, null, 2)}`
        : '',
    ].filter(Boolean).join('\n\n');

    // Run LangGraph director agent

    console.log("CONTEXT", contextBlock)
    const agentResult = await runDirectorAgent({
      sessionId,
      userPrompt:  prompt,
      contextBlock,
      projectId,
      videoId,
      creditId:    project.creditId ? String(project.creditId) : undefined,
      userId,
    });

    // Debit AI credits for this turn
    if (agentResult.tokensUsed >= 0) {
      await incrementUsage(userId, 'aiCreditsUsed', agentResult.tokensUsed).catch((e) =>
        console.error('[chat] aiCreditsUsed increment failed:', e)
      );
    }

    // HITL: execution was blocked — persist only the user turn and return options
    if (agentResult.requiresHumanInput) {
      const isFirst = session.messages.length === 0;
      const hitlOp: any = {
        $push: { messages: { role: 'user', content: prompt, creditsUsed: 0, timestamp: new Date() } },
        $inc:  { totalCreditsUsed: agentResult.tokensUsed },
      };
      if (isFirst) hitlOp.$set = { title: prompt.substring(0, 50) };
      await ChatSessionModel.findByIdAndUpdate(sessionId, hitlOp);

      res.json({
        success: true,
        data: {
          actionType:        ChatActionType.HUMAN_INPUT_REQUIRED,
          message:           agentResult.humanInputContext?.reason ?? 'Action requires confirmation',
          humanInputContext: agentResult.humanInputContext,
          creditsUsed:       agentResult.tokensUsed,
        },
      });
      return;
    }

    // Aggregate tool results into a single response shape matching ChatActionResult
    const toolResults  = agentResult.toolResults;
    const last         = toolResults[toolResults.length - 1] as ToolResult | undefined;
    const allMessages  = toolResults.map((r) => r.message).join(' ');
    const assistantMsg = agentResult.content || toolResults.map((r) => r.assistantContent).join(' ');
    const tokensUsed   = agentResult.tokensUsed;

    // Re-fetch project so the response contains the current (post-mutation) project document
    const updatedProject = await ProjectModel.findById(projectId).lean();

    // Build last-result shape for the HTTP response
    const responseData = {
      actionType:        last?.actionType       ?? ChatActionType.MODIFICATIONS_UPDATED,
      message:           allMessages || assistantMsg,
      project:           updatedProject,
      modifications:     last?.modifications,
      credit:            last?.credit,
      template:          last?.template,
      templateId:        last?.templateId,
      appliedTemplateId: last?.appliedTemplateId,
    };

    // Persist both turns + update session credit counter
    const isFirstMessage = session.messages.length === 0;
    const updateOp: any = {
      $push: {
        messages: {
          $each: [
            { role: 'user',      content: prompt,        creditsUsed: 0,          timestamp: new Date() },
            { role: 'assistant', content: assistantMsg,  creditsUsed: tokensUsed,
              ...(last?.appliedTemplateId ? { appliedTemplateId: last.appliedTemplateId } : {}),
              timestamp: new Date() },
          ],
        },
      },
      $inc: { totalCreditsUsed: tokensUsed },
    };
    if (isFirstMessage) updateOp.$set = { title: prompt.substring(0, 50) };
    await ChatSessionModel.findByIdAndUpdate(sessionId, updateOp);

    res.json({ success: true, data: { ...responseData, creditsUsed: tokensUsed } });
  } catch (error) {
    next(error);
  }
}
