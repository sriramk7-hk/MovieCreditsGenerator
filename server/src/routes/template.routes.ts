import { Router } from "express";
import { createTemplate, deleteTemplate, getTemplateById, getTemplates, updateTemplate } from "../controllers/template.controller"


const WITH_TOKEN = (base: string, router: Router) => {
  router.get(`${base}/`, getTemplates);
  router.get(`${base}/:id`, getTemplateById);
  router.post(`${base}/`, createTemplate);
  router.patch(`${base}/:id`, updateTemplate);
  router.delete(`${base}/:id`, deleteTemplate);
  return router;
}

export default { WITH_TOKEN }