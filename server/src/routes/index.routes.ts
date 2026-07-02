import { Router } from "express"
import { authMiddleware } from "../middleware/auth.middleware"
import creditsRoutes from "./credits.routes"
import ingestionRoutes from "./ingestion.routes"
import renderRoutes from "./render.routes"
import templateRoutes from "./template.routes"
import projectRoutes from "./project.routes"
import mediaRoutes from "./media.routes"
import chatRoutes from "./chat.routes"
import aiSceneRoutes from "./aiScene.routes"
// import billingRoutes from "./billing.routes" // Uncomment when Stripe keys are configured

const WITH_TOKEN = (): Router => {
    const router = Router()
    router.use(authMiddleware)
    creditsRoutes.WITH_TOKEN("/credits", router)
    ingestionRoutes.WITH_TOKEN("/ingest", router)
    renderRoutes.WITH_TOKEN("/render", router)
    templateRoutes.WITH_TOKEN("/templates", router)
    projectRoutes.WITH_TOKEN("/projects", router)
    mediaRoutes.WITH_TOKEN("/media", router)
    chatRoutes.WITH_TOKEN("/chat", router)
    aiSceneRoutes.WITH_TOKEN("/ai-scene", router)
    // billingRoutes.WITH_TOKEN("/billing", router) // Uncomment when Stripe keys are configured
    return router
}

export default { WITH_TOKEN }