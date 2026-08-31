import { Router } from "express";
import {
    createProject,
    listProjects,
    getBuiltInProjects,
    getProject,
    addVideo,
    updateVideo,
    updateProject,
    getDeveloperStatus,
    saveAsBuiltInProject,
    deleteBuiltInProject,
    applyTemplateSmart,
} from '../controllers/project.controller';
import { developerMiddleware } from '../middleware/developer.middleware';

const WITH_TOKEN = (basePath: string, router: Router) => {
    router.post(basePath, createProject);
    router.get(basePath, listProjects);
    router.get(`${basePath}/built-in`, getBuiltInProjects);
    router.get(`${basePath}/me/developer-status`, getDeveloperStatus);
    router.post(`${basePath}/built-in`, developerMiddleware, saveAsBuiltInProject);
    router.delete(`${basePath}/built-in/:projectId`, developerMiddleware, deleteBuiltInProject);
    router.get(`${basePath}/:projectId`, getProject);
    router.patch(`${basePath}/:projectId`, updateProject);
    router.post(`${basePath}/:projectId/videos`, addVideo);
    router.put(`${basePath}/:projectId/videos/:videoId`, updateVideo);
    router.post(`${basePath}/:projectId/videos/:videoId/apply-template`, applyTemplateSmart);
}

export default { WITH_TOKEN };
