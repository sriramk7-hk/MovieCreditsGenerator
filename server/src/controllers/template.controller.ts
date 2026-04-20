
import { Request, Response, NextFunction } from 'express';
import { TemplateModel } from '../models/Template.model';
import { DEFAULT_TEMPLATE } from '../types/template.types';
import { createError } from '../middleware/error.middleware';
import httpStatus from 'http-status';


const getTemplates = async (_req: Request, res: Response, next: NextFunction) => {
    try {
        const templates = await TemplateModel.find().sort({ isBuiltIn: -1, createdAt: -1 });
        res.json({ success: true, data: templates });
    } catch (error) { next(error); }
};


const getTemplateById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const template = await TemplateModel.findById(req.params.id);
        if (!template) throw createError('Template not found', httpStatus.NOT_FOUND);
        res.json({ success: true, data: template });
    } catch (error) { next(error); }
};


const createTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const body = req.body as Record<string, unknown>;
        const merged = { ...DEFAULT_TEMPLATE, ...body };
        const template = new TemplateModel(merged);
        await template.save();
        res.status(201).json({ success: true, data: template });
    } catch (error) { next(error); }
};

const updateTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const template = await TemplateModel.findByIdAndUpdate(req.params.id, req.body, { new: true });
        if (!template) throw createError('Template not found', httpStatus.NOT_FOUND);
        res.json({ success: true, data: template });
    } catch (error) { next(error); }
};

const deleteTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const template = await TemplateModel.findById(req.params.id);
        if (!template) throw createError('Template not found', httpStatus.NOT_FOUND);
        if (template.isBuiltIn) throw createError('Cannot delete built-in templates', httpStatus.FORBIDDEN);
        await template.deleteOne();
        res.json({ success: true, data: { deleted: req.params.id } });
    } catch (error) { next(error); }
};


export { getTemplates, getTemplateById, createTemplate, updateTemplate, deleteTemplate }
