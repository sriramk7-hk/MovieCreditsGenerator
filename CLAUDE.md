# CLAUDE.md
> Auto-generated project context. Read this at the start of every session.
> Last updated: 2026-05-26

## Stack
- **Language/runtime:** TypeScript (Node 22 server, React 19 client)
- **Frameworks:** Next.js 16 (App Router) · Express 4
- **Key libraries:** Remotion 4 (render engine) · BullMQ + Redis (job queues) · Socket.IO (live progress) · LangChain + LangGraph (AI agents) · Mongoose (MongoDB ODM) · better-auth (auth + billing fields) · Stripe (payments) · Zustand (client state) · Tailwind v4 + shadcn
- **DB / infra:** MongoDB · Redis · Cloudflare R2 (media storage) · Google Gemini (AI) · Docker Compose (local infra)

## Folder Map
- `/client` — Next.js 16 frontend (App Router, `src/app/`)
- `/client/src/app` — Route pages: `editor/`, `export/`, `projects/`, `renders/`, `plans/`, `sign-in/`, `sign-up/`
- `/client/src/components` — Shared UI components (shadcn-based)
- `/client/src/store` — Zustand stores: `creditsStore`, `projectStore`, `templateStore`
- `/client/src/hooks` — Custom hooks: `useLayoutEngine`, `useMergedTemplate`, `useRenderJob`
- `/server/src` — Express app entry (`index.ts`), all backend logic
- `/server/src/controllers` — Route handlers: billing, chat, credits, ingestion, project, render, template
- `/server/src/jobs` — BullMQ workers: `parse.worker.ts`, `render.worker.ts`
- `/server/src/services` — Business logic: render, layout, embedding, Gemini, feasibility; AI agents (LangGraph)
- `/server/src/services/agents` — LangGraph agents: `ingestion-agent/`, `director-assistant-agent/`
- `/server/src/models` — Mongoose models: Project, Credit, Template, Media, ChatSession, FreeElementAsset
- `/server/render-engine` — Standalone Remotion project (bundled separately); compositions: CreditsRoll, KineticLayout, SequenceComposition, SplitScreenLayout, TitleCardLayout
- `/server/output` — Rendered video output files
- `/server/uploads` — Temporary upload staging

## Module Summary
- **Ingestion pipeline** — Upload PDF/Excel/JSON → BullMQ parse worker → AI-powered credit extraction (LangGraph ingestion-agent) → user review step → saved to MongoDB
- **Editor** — Credit editing UI with layout engine; merges template + credits into Remotion composition config
- **Render pipeline** — Render job queued via BullMQ → render worker bundles Remotion engine → renders video → uploads to R2 → progress via Socket.IO
- **AI Chat** — Director assistant LangGraph agent for iterative credit editing via chat interface
- **Billing** — Stripe checkout/webhooks, three-tier plans (free/basic/pro), monthly usage quotas via better-auth `additionalFields`, enforced in render + chat controllers
- **Auth** — better-auth with email/password + social (Google/GitHub); session managed server-side

## Current State
### Done
- Full ingestion → parse → review flow
- Editor with template/layout system
- Render pipeline (BullMQ + Remotion) with failed-render status
- Social auth integrations (Google/GitHub sign-up)
- Stripe billing + three-tier quota enforcement
- Codec and resolution settings per render job
- Elements and assets panel in editor
- Socket.IO live render progress

### In Progress
- Export page (`/export/[projectId]/[videoId]`) — currently open in IDE

### TODO / Known Issues
- (Fill in with user as tasks come up)

## Key Files
- `server/src/index.ts` — Express app bootstrap, middleware, route mounting
- `server/src/jobs/render.worker.ts` — Remotion render worker (BullMQ consumer)
- `server/src/jobs/parse.worker.ts` — AI parse worker (BullMQ consumer)
- `server/src/services/agents/ingestion-agent/index.ts` — LangGraph ingestion agent
- `server/src/services/agents/director-assistant-agent/index.ts` — LangGraph chat agent
- `server/src/lib/plans.config.ts` — Plan definitions (free/basic/pro) and quota limits
- `server/src/lib/entitlements.ts` — Quota enforcement helpers
- `server/render-engine/src/Root.tsx` — Remotion composition registry
- `client/src/store/creditsStore.ts` — Primary credits editor state
- `client/src/hooks/useRenderJob.ts` — Render job initiation + progress polling
- `client/src/app/export/[projectId]/[videoId]/page.tsx` — Export/download page

## Conventions & Patterns
- DB writes deferred until user confirms reviewed parse result (parse worker is stateless)
- BullMQ queues: one queue for parse jobs, one for render jobs; workers run as separate processes
- Socket.IO used for real-time render progress events (not polling)
- R2 for all media (uploaded assets + rendered output); presigned URLs for client access
- Zod for input validation on server routes
- Zustand stores use Immer for immutable updates
- `better-auth` additionalFields used for usage counters (renders this month, AI messages this month)

## Gotchas
- `render-engine/` is a separate Node project with its own `package.json`; must be built/bundled independently before render worker can use it
- Next.js 16 has breaking API changes vs older versions — see `client/AGENTS.md`; check `node_modules/next/dist/docs/` before writing Next.js code
- Render worker and parse worker must be started as separate processes (`npm run worker:parse`, `npm run worker:render`)
- Redis must be running for BullMQ queues and Socket.IO adapter; see `docker-compose.yml`
- Gemini API key and R2 credentials required in `server/.env`; see `.env.example`

## Do Not Touch
- `server/render-engine/build/` — compiled Remotion bundle, generated artifact
- `server/output/` — rendered video files
- `server/uploads/` — transient upload files
