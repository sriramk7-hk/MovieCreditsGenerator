export interface PlanFeatureItem {
  label: string;
  enabled: boolean;
}

export interface PlanConfig {
  // Display
  planName: string;
  badge: string;
  desc: string;
  pricePerMonth: string;

  // Limits (enforced server-side, displayed client-side)
  maxProjects: number;
  monthlyRendersAllowed: number;
  monthlyRenderMinutesAllowed: number;
  monthlyAiCreditsAllowed: number; // raw Gemini tokens
  storageLimitGb: number;

  // Technical (server-side only)
  maxResolution: '1080p' | '4k';
  renderQueuePriority: number; // BullMQ priority — lower is higher priority

  // Pricing page feature checklist
  features: PlanFeatureItem[];
}

export const PLANS_CONFIG: Record<'free' | 'basic' | 'pro', PlanConfig> = {
  free: {
    planName: 'Free',
    badge: 'FREE TIER',
    desc: 'Limited to 3 projects and 5 renders per month.',
    pricePerMonth: '$0',
    maxProjects: 3,
    monthlyRendersAllowed: 5,
    monthlyRenderMinutesAllowed: 5,
    monthlyAiCreditsAllowed: 5_000,
    storageLimitGb: 1,
    maxResolution: '1080p',
    renderQueuePriority: 20,
    features: [
      { label: '3 projects',                enabled: true  },
      { label: '5 renders / month',         enabled: true  },
      { label: '5 render minutes / month',  enabled: true  },
      { label: '1 GB storage',              enabled: true  },
      { label: '5 AI credits / month',      enabled: true  },
      { label: '1080p export',              enabled: true  },
      { label: 'Priority rendering',        enabled: false },
      { label: 'ProRes codec',              enabled: false },
      // { label: 'Team collaboration',        enabled: false },
    ],
  },
  basic: {
    planName: 'Basic',
    badge: 'BASIC',
    desc: 'Limited to 5 projects and 10 renders per month.',
    pricePerMonth: '$9',
    maxProjects: 5,
    monthlyRendersAllowed: 10,
    monthlyRenderMinutesAllowed: 10,
    monthlyAiCreditsAllowed: 50_000,
    storageLimitGb: 5,
    maxResolution: '1080p',
    renderQueuePriority: 10,
    features: [
      { label: '5 projects',               enabled: true  },
      { label: '10 renders / month',       enabled: true  },
      { label: '10 render minutes / month', enabled: true  },
      { label: '5 GB storage',             enabled: true  },
      { label: '50 AI credits / month',    enabled: true  },
      { label: '1080p export',             enabled: true  },
      { label: 'Priority rendering',       enabled: true  },
      { label: 'ProRes codec',             enabled: false },
      // { label: 'Team collaboration',       enabled: false },
    ],
  },
  pro: {
    planName: 'Pro',
    badge: 'PRO',
    desc: '50 projects and renders. 30 GB storage.',
    pricePerMonth: '$29',
    maxProjects: 50,
    monthlyRendersAllowed: 50,
    monthlyRenderMinutesAllowed: 200,
    monthlyAiCreditsAllowed: 1_000_000,
    storageLimitGb: 30,
    maxResolution: '4k',
    renderQueuePriority: 1,
    features: [
      { label: '50 projects',          enabled: true },
      { label: '50 renders / month',   enabled: true },
      { label: '200 render minutes / month',  enabled: true },
      { label: '30 GB storage',               enabled: true },
      { label: '100 AI credits / month',        enabled: true },
      { label: '4K export',                   enabled: true },
      { label: 'Priority rendering',          enabled: true },
      { label: 'ProRes codec',                enabled: true },
      // { label: 'Team collaboration',          enabled: true },
    ],
  },
};

export function getPlanConfig(plan: string): PlanConfig {
  return PLANS_CONFIG[plan as keyof typeof PLANS_CONFIG] ?? PLANS_CONFIG.free;
}
