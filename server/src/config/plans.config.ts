// Single source of truth lives in the shared package.
// Both server and client import from @shared/config/plans.config.
export type { PlanConfig } from '@shared/config/plans.config';
export { PLANS_CONFIG, getPlanConfig } from '@shared/config/plans.config';

// Backwards-compatible aliases used throughout the server codebase
import { PlanConfig as _PlanConfig, PLANS_CONFIG as _PLANS_CONFIG, getPlanConfig as _getPlanConfig } from '@shared/config/plans.config';
export type PlanFeatures = _PlanConfig;
export const PLANS_BLUEPRINT = _PLANS_CONFIG;
export const getPlanFeatures = _getPlanConfig;
