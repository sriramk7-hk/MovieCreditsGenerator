import { Router } from "express";
import { createProject, listProjects, getBuiltInProjects, getProject, addVideo, updateVideo, updateProject } from '../controllers/project.controller';

const WITH_TOKEN = (basePath: string, router: Router) => {
    router.post(basePath, createProject);
    router.get(basePath, listProjects);
    router.get(`${basePath}/built-in`, getBuiltInProjects);
    router.get(`${basePath}/:projectId`, getProject);
    router.patch(`${basePath}/:projectId`, updateProject);
    router.post(`${basePath}/:projectId/videos`, addVideo);
    router.put(`${basePath}/:projectId/videos/:videoId`, updateVideo);
}

export default { WITH_TOKEN };
