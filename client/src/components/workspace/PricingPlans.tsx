'use client';

import React from 'react';
import { Check, X } from 'lucide-react';
import { PLANS_CONFIG, type PlanConfig } from '@shared/config/plans.config';

interface PricingPlansProps {
  currentPlan?: string;
  onUpgrade?: (plan: 'basic' | 'pro') => void;
}

interface PlanCardProps {
  planKey: 'free' | 'basic' | 'pro';
  config: PlanConfig;
  isCurrent: boolean;
  isPopular: boolean;
  onUpgrade?: () => void;
}

function PlanCard({ planKey, config, isCurrent, isPopular, onUpgrade }: PlanCardProps) {
  const isHighlighted = isPopular;

  return (
    <div
      className="relative flex flex-col rounded-[var(--r-xl)] border transition-all"
      style={{
        background: isHighlighted ? 'var(--bg-card)' : 'var(--bg-elevated)',
        borderColor: isHighlighted ? 'var(--gold-40)' : isCurrent ? 'var(--border-default)' : 'var(--border-subtle)',
        boxShadow: isHighlighted ? '0 0 0 1px var(--gold-40), var(--shadow-lg)' : undefined,
        flex: '1 1 0',
        minWidth: 0,
      }}
    >
      {/* MOST POPULAR badge */}
      {isPopular && (
        <div
          className="absolute -top-3 left-1/2 -translate-x-1/2 text-[10px] font-bold tracking-widest !px-3 !py-1 rounded-full"
          style={{
            background: 'linear-gradient(135deg, var(--gold-40), var(--gold-30))',
            color: '#07070F',
            whiteSpace: 'nowrap',
          }}
        >
          MOST POPULAR
        </div>
      )}

      <div className="flex flex-col gap-5 !p-6 flex-1">
        {/* Header */}
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-[0.15em] uppercase"
              style={{ color: isHighlighted ? 'var(--gold-30)' : 'var(--text-muted)' }}>
              {config.badge}
            </span>
            {isCurrent && (
              <span
                className="text-[9px] font-bold tracking-widest !px-2 !py-0.5 rounded-full border"
                style={{ color: 'var(--text-muted)', borderColor: 'var(--border-default)' }}
              >
                ACTIVE
              </span>
            )}
          </div>
          <h3 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
            {config.planName}
          </h3>
          <div className="flex items-baseline gap-1 !mt-1">
            <span className="text-3xl font-extrabold" style={{ color: 'var(--text-primary)' }}>
              {config.pricePerMonth}
            </span>
            {config.pricePerMonth !== '$0' && (
              <span className="text-sm" style={{ color: 'var(--text-muted)' }}>/mo</span>
            )}
          </div>
          <p className="text-xs !mt-1" style={{ color: 'var(--text-secondary)' }}>
            {config.desc}
          </p>
        </div>

        {/* Feature list */}
        <ul className="flex flex-col gap-2.5 flex-1">
          {config.features.map((feature) => (
            <li key={feature.label} className="flex items-center gap-2.5">
              {feature.enabled ? (
                <Check
                  className="size-3.5 shrink-0"
                  style={{ color: isHighlighted ? 'var(--gold-30)' : '#4ade80' }}
                />
              ) : (
                <X className="size-3.5 shrink-0" style={{ color: 'var(--text-muted)', opacity: 0.4 }} />
              )}
              <span
                className="text-sm"
                style={{
                  color: feature.enabled ? 'var(--text-primary)' : 'var(--text-muted)',
                  textDecoration: feature.enabled ? 'none' : 'line-through',
                  opacity: feature.enabled ? 1 : 0.5,
                }}
              >
                {feature.label}
              </span>
            </li>
          ))}
        </ul>

        {/* CTA button */}
        <div className="!mt-auto !pt-2">
          {isCurrent ? (
            <div
              className="w-full !py-2.5 text-sm font-semibold text-center rounded-[var(--r-md)] border"
              style={{ color: 'var(--text-muted)', borderColor: 'var(--border-subtle)' }}
            >
              Current Plan
            </div>
          ) : (
            <button
              onClick={onUpgrade}
              className="w-full !py-2.5 text-sm font-semibold rounded-[var(--r-md)] transition-all hover:opacity-90 active:scale-[0.98]"
              style={
                isHighlighted
                  ? {
                      background: 'linear-gradient(135deg, var(--gold-40), var(--gold-30))',
                      color: '#07070F',
                    }
                  : {
                      background: 'var(--bg-canvas)',
                      color: 'var(--text-primary)',
                      border: '1px solid var(--border-default)',
                    }
              }
            >
              {planKey === 'basic' ? 'Upgrade to Basic' : `Upgrade to Pro`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function PricingPlans({ currentPlan = 'free', onUpgrade }: PricingPlansProps) {
  const planEntries = (Object.entries(PLANS_CONFIG) as Array<['free' | 'basic' | 'pro', PlanConfig]>);

  return (
    <div className="flex flex-col gap-8">
      {/* Title block */}
      <div className="text-center flex flex-col gap-2">
        <h2
          className="text-2xl font-extrabold tracking-tight"
          style={{ fontFamily: 'Cinzel, serif', color: 'var(--text-primary)' }}
        >
          Choose Your Plan
        </h2>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Upgrade anytime. Downgrade or cancel whenever you want.
        </p>
      </div>

      {/* Cards */}
      <div className="flex gap-5 items-stretch !pt-4" style={{ overflowX: 'auto' }}>
        {planEntries.map(([key, config]) => (
          <PlanCard
            key={key}
            planKey={key}
            config={config}
            isCurrent={currentPlan === key}
            isPopular={key === 'pro'}
            onUpgrade={key !== 'free' ? () => onUpgrade?.(key) : undefined}
          />
        ))}
      </div>

      {/* Footer note */}
      <p className="text-center text-xs" style={{ color: 'var(--text-muted)' }}>
        All plans include SSL, automatic backups, and 24/7 infrastructure monitoring.
        Prices in USD. Cancel anytime.
      </p>
    </div>
  );
}
