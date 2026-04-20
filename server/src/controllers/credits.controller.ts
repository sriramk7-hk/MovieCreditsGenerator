import { Request, Response, NextFunction } from 'express';
import { CreditModel } from '../models/Credit.model';
import { createError } from '../middleware/error.middleware';
import { CreditSchema, Department } from '../types/credit.types';

/**
 * GET /api/credits
 * List all credit projects (paginated).
 */
export async function listCredits(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(50, Number(req.query.limit ?? 12));
    const skip = (page - 1) * limit;

    const [credits, total] = await Promise.all([
      CreditModel.find({}, { departments: 0 }).sort({ createdAt: -1 }).skip(skip).limit(limit),
      CreditModel.countDocuments(),
    ]);

    res.json({ success: true, data: { credits, total, page, limit } });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/credits/:id
 * Fetch a full credit schema by ID.
 */
export async function getCreditById(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const credit = await CreditModel.findById(req.params.id).populate('templateId');
    if (!credit) throw createError('Credit not found', 404);
    res.json({ success: true, data: credit });
  } catch (error) {
    next(error);
  }
}

/**
 * PATCH /api/credits/:id
 * Update credit metadata or the full departments array.
 */
export async function updateCredit(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const { projectName, departments, templateId, templateModifications } = req.body as Partial<CreditSchema>;
    const update: Partial<CreditSchema & { updatedAt: string }> = { updatedAt: new Date().toISOString() };

    if (projectName) update.projectName = projectName;
    if (departments) update.departments = departments;
    if (templateId) update.templateId = templateId;
    if (templateModifications) update.templateModifications = templateModifications;

    const credit = await CreditModel.findByIdAndUpdate(req.params.id, update, { new: true }).populate('templateId');
    if (!credit) throw createError('Credit not found', 404);
    res.json({ success: true, data: credit });
  } catch (error) {
    next(error);
  }
}



/**
 * DELETE /api/credits/:id
 */
export async function deleteCredit(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const credit = await CreditModel.findByIdAndDelete(req.params.id);
    if (!credit) throw createError('Credit not found', 404);
    res.json({ success: true, data: { deleted: req.params.id } });
  } catch (error) {
    next(error);
  }
}
