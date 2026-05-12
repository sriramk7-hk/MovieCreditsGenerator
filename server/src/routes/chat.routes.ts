import { Router } from 'express';
import { listSessions, createSession, getSession, sendMessage } from '../controllers/chat.controller';

const WITH_TOKEN = (basePath: string, router: Router) => {
  router.get(`${basePath}/sessions`, listSessions);
  router.post(`${basePath}/sessions`, createSession);
  router.get(`${basePath}/sessions/:sessionId`, getSession);
  router.post(`${basePath}/sessions/:sessionId/message`, sendMessage);
};

export default { WITH_TOKEN };
