
import { Request, Response, NextFunction } from 'express';
import { TemplateModel } from '../models/Template.model';
import { DEFAULT_TEMPLATE } from '../types/template.types';
import { createError } from '../middleware/error.middleware';
import httpStatus from 'http-status';


const getTemplates = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = (req as any).userId as string;
        const templates = await TemplateModel.find({
            $or: [{ isBuiltIn: true }, { userId }],
        }).sort({ isBuiltIn: -1, createdAt: -1 });
        res.json({ success: true, data: templates });
    } catch (error) { next(error); }
};


const getTemplateById = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = (req as any).userId as string;
        const template = await TemplateModel.findOne({
            _id: req.params.id,
            $or: [{ isBuiltIn: true }, { userId }],
        });
        if (!template) throw createError('Template not found', httpStatus.NOT_FOUND);
        res.json({ success: true, data: template });
    } catch (error) { next(error); }
};


const createTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = (req as any).userId as string;
        const body = req.body as Record<string, unknown>;
        const merged = { ...DEFAULT_TEMPLATE, ...body, userId, isBuiltIn: false };
        const template = new TemplateModel(merged);
        await template.save();
        res.status(201).json({ success: true, data: template });
    } catch (error) { next(error); }
};

const updateTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = (req as any).userId as string;
        const template = await TemplateModel.findOneAndUpdate(
            { _id: req.params.id, userId, isBuiltIn: { $ne: true } },
            req.body,
            { new: true },
        );
        if (!template) throw createError('Template not found', httpStatus.NOT_FOUND);
        res.json({ success: true, data: template });
    } catch (error) { next(error); }
};

const deleteTemplate = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId = (req as any).userId as string;
        const template = await TemplateModel.findById(req.params.id);
        if (!template) throw createError('Template not found', httpStatus.NOT_FOUND);
        if (template.isBuiltIn) throw createError('Cannot delete built-in templates', httpStatus.FORBIDDEN);
        if (template.userId !== userId) throw createError('Forbidden', httpStatus.FORBIDDEN);
        await template.deleteOne();
        res.json({ success: true, data: { deleted: req.params.id } });
    } catch (error) { next(error); }
};


export { getTemplates, getTemplateById, createTemplate, updateTemplate, deleteTemplate }
