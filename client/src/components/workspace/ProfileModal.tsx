'use client';

import React from 'react';
import {
  LogOut, Settings, BarChart2, Bell, CreditCard,
  Film, SlidersHorizontal, Trash2,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { signOut, useSession } from '@/lib/auth-client';
import { api } from '@/lib/api';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { PLANS_CONFIG, getPlanConfig } from '@shared/config/plans.config';

interface ProfileModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function getInitials(name?: string, email?: string): string {
  if (name) return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
  if (email) return email[0].toUpperCase();
  return 'U';
}

// ── Inline toggle (no dep) ────────────────────────────────────────────────────
function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-200"
      style={{ background: checked ? 'var(--gold-30)' : 'var(--bg-canvas)' }}
    >
      <span
        className="pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200"
        style={{ margin: 2, transform: checked ? 'translateX(20px)' : 'translateX(0)' }}
      />
    </button>
  );
}

// ── Stat bar row ──────────────────────────────────────────────────────────────
function StatBar({
  label, used, max, unit = '', color = '#4ade80',
}: { label: string; used: number; max: number; unit?: string; color?: string }) {
  const unlimited = max >= 1_000_000;
  const pct = unlimited ? 0 : Math.min(100, (used / max) * 100);
  const barColor = pct > 80 ? 'var(--error)' : color;
  const fmtVal = (v: number) =>
    unit === 'GB' ? `${v.toFixed(2)} GB` : String(v);
  const usedFmt = fmtVal(used);
  const maxFmt  = unit === 'GB' ? `${max} GB` : String(max);

  return (
    <div className="flex flex-col gap-2 !p-4 rounded-[var(--r-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
      <div className="flex items-center justify-between">
        <span className="text-sm text-[var(--text-secondary)]">{label}</span>
        <span className="text-sm font-medium" style={{ color: pct > 60 ? color : 'var(--text-primary)' }}>
          {usedFmt}
          <span className="text-[var(--text-muted)] font-normal"> / {unlimited ? '∞' : maxFmt}</span>
        </span>
      </div>
      {!unlimited && (
        <div className="w-full h-1.5 rounded-full bg-[var(--bg-canvas)] overflow-hidden">
          <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: barColor }} />
        </div>
      )}
    </div>
  );
}

// ── Plan meta — derived directly from the shared config (single source of truth) ─
function getPlanMeta(plan: string) {
  const c = getPlanConfig(plan);
  return {
    label:           `${c.planName} Plan`,
    badge:           c.badge,
    desc:            c.desc,
    maxProjects:     c.maxProjects,
    monthlyRenders:  c.monthlyRendersAllowed,
    storageLimitGb:  c.storageLimitGb,
    monthlyAiCredits: c.monthlyAiCreditsAllowed,
    priceLabel:      c.pricePerMonth ? `${c.pricePerMonth}/mo` : '',
  };
}

// ── Billing row (Settings tab) ───────────────────────────────────────────────
// Free users see "Upgrade" which opens /plans. Paid users see "Manage" which
// fetches a fresh signed portal URL from the server and redirects to the
// hosted customer portal (LSq handles cancel / plan change / payment methods).
function BillingRow({ plan, planLabel }: { plan: string; planLabel: string }) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [testMode, setTestMode] = React.useState(false);
  const isPaid = plan === 'basic' || plan === 'pro';

  // Fetch subscription snapshot on mount to surface the TEST MODE indicator.
  // Cheap read (single user-doc lookup on the server) — keeps devs from
  // mistaking a test-mode purchase for a real one.
  React.useEffect(() => {
    if (!isPaid) return;
    let cancelled = false;
    api.billing.getSubscription()
      .then((sub) => { if (!cancelled) setTestMode(sub.testMode === true); })
      .catch(() => { /* non-critical — silently skip */ });
    return () => { cancelled = true; };
  }, [isPaid]);

  async function handleManage() {
    setError(null);
    setLoading(true);
    try {
      const { url } = await api.billing.createPortal();
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open billing portal.');
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-3 !p-3 rounded-[var(--r-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
        <CreditCard className="size-4 text-[var(--text-muted)] shrink-0" />
        <div className="flex flex-col gap-0.5 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-sm text-[var(--text-primary)]">Billing & Plan</span>
            {testMode && (
              <span
                className="text-[9px] font-bold tracking-widest !px-1.5 !py-0.5 rounded-full border"
                style={{ color: '#f59e0b', borderColor: '#f59e0b', background: 'rgba(245, 158, 11, 0.08)' }}
                title="This subscription came from Lemon Squeezy test mode."
              >
                TEST MODE
              </span>
            )}
          </div>
          <span className="text-xs text-[var(--text-secondary)]">{planLabel}</span>
        </div>
        {isPaid ? (
          <button
            onClick={handleManage}
            disabled={loading}
            className="shrink-0 !px-3 !py-1.5 text-xs font-medium rounded-[var(--r-md)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-all disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'Opening…' : 'Manage'}
          </button>
        ) : (
          <button
            onClick={() => router.push('/plans')}
            className="shrink-0 !px-3 !py-1.5 text-xs font-semibold rounded-[var(--r-md)] transition-all cursor-pointer"
            style={{ background: 'linear-gradient(135deg, var(--gold-40), var(--gold-30))', color: '#07070F' }}
          >
            Upgrade
          </button>
        )}
      </div>
      {error && (
        <span className="text-[11px] !pl-3" style={{ color: 'var(--error)' }}>{error}</span>
      )}
    </div>
  );
}

// ── Tabs ──────────────────────────────────────────────────────────────────────

function SettingsTab({ user, onSignOut }: { user: any; onSignOut: () => void }) {
  const [emailNotifs, setEmailNotifs] = React.useState(true);
  const plan = user?.plan ?? 'free';
  const planLabel = getPlanMeta(plan).label;

  return (
    <div className="flex flex-col gap-6">
      {/* PROFILE */}
      <section>
        <h3 className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-[0.12em] !mb-3">
          Profile
        </h3>
        <div className="flex items-center gap-4 !p-4 rounded-[var(--r-lg)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
          <Avatar size="lg">
            <AvatarImage src={user?.image} />
            <AvatarFallback className="bg-gradient-to-br from-[var(--gold-40)] to-[var(--gold-50)] text-[#07070F] text-base font-bold">
              {getInitials(user?.name, user?.email)}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col gap-0.5 flex-1 min-w-0">
            <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
              {user?.name || 'Anonymous'}
            </span>
            <span className="text-xs text-[var(--text-secondary)] truncate">{user?.email}</span>
          </div>
          <button className="shrink-0 !px-3 !py-1.5 text-xs font-medium rounded-[var(--r-md)] border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] transition-all">
            Edit
          </button>
        </div>
      </section>

      {/* PREFERENCES */}
      <section>
        <h3 className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-[0.12em] !mb-3">
          Preferences
        </h3>
        <div className="flex flex-col gap-2">
          {/* Email notifications */}
          {/* <div className="flex items-center gap-3 !p-3 rounded-[var(--r-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
            <Bell className="size-4 text-[var(--text-muted)] shrink-0" />
            <div className="flex flex-col gap-0.5 flex-1">
              <span className="text-sm text-[var(--text-primary)]">Email notifications</span>
              <span className="text-xs text-[var(--text-secondary)]">Render complete, project updates</span>
            </div>
            <Toggle checked={emailNotifs} onChange={setEmailNotifs} />
          </div> */}

          {/* Billing & Plan */}
          <BillingRow plan={plan} planLabel={planLabel} />

          {/* Default template */}
          {/* <button className="flex items-center gap-3 w-full !p-3 rounded-[var(--r-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-default)] hover:bg-[var(--bg-card)] transition-all text-left cursor-pointer">
            <Film className="size-4 text-[var(--text-muted)] shrink-0" />
            <div className="flex flex-col gap-0.5 flex-1">
              <span className="text-sm text-[var(--text-primary)]">Default template</span>
              <span className="text-xs text-[var(--text-secondary)]">Classic Cinema</span>
            </div>
            <ChevronRight className="size-4 text-[var(--text-muted)]" />
          </button> */}

          {/* Default render preset */}
          {/* <button className="flex items-center gap-3 w-full !p-3 rounded-[var(--r-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-default)] hover:bg-[var(--bg-card)] transition-all text-left cursor-pointer">
            <SlidersHorizontal className="size-4 text-[var(--text-muted)] shrink-0" />
            <div className="flex flex-col gap-0.5 flex-1">
              <span className="text-sm text-[var(--text-primary)]">Default render preset</span>
              <span className="text-xs text-[var(--text-secondary)]">1080p · H.265 · 30fps</span>
            </div>
            <ChevronRight className="size-4 text-[var(--text-muted)]" />
          </button> */}
        </div>
      </section>

      {/* DANGER ZONE */}
      <section>
        <h3 className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-[0.12em] !mb-3">
          Danger Zone
        </h3>
        <div className="flex items-center gap-3 !p-4 rounded-[var(--r-lg)] bg-[var(--bg-elevated)] border border-[var(--error)]/20">
          <Trash2 className="size-4 text-[var(--error)] shrink-0" />
          <div className="flex flex-col gap-0.5 flex-1">
            <span className="text-sm font-medium text-[var(--error)]">Delete account</span>
            <span className="text-xs text-[var(--text-secondary)]">Permanently remove your projects and renders.</span>
          </div>
          <button className="shrink-0 !px-3 !py-1.5 text-xs font-semibold rounded-[var(--r-md)] border border-[var(--error)] text-[var(--error)] hover:bg-[var(--error)]/10 transition-all">
            Delete…
          </button>
        </div>
      </section>
    </div>
  );
}

function UsageTab({ user }: { user: any }) {
  const plan = (user?.plan as string) ?? 'free';
  const isPro = plan === 'pro';
  const meta = getPlanMeta(plan);

  const rendersUsed    = (user?.rendersUsed    as number) ?? 0;
  const aiTokensUsed   = (user?.aiCreditsUsed  as number) ?? 0;
  const aiCreditsUsed  = Math.floor(aiTokensUsed / 1000);
  const aiCreditsMax   = Math.floor(meta.monthlyAiCredits / 1000);
  const storageUsed    = (user?.storageUsedGb  as number) ?? 0;
  const [projectCount, setProjectCount] = React.useState<number>(0);

  React.useEffect(() => {
    api.projects.list()
      .then((d: any) => setProjectCount((d.projects as unknown[]).length))
      .catch(() => {});
  }, []);

  return (
    <div className="flex flex-col gap-5">
      {/* CURRENT PLAN */}
      <section>
        <h3 className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-[0.12em] !mb-3">
          Current Plan
        </h3>
        <div className="!p-4 rounded-[var(--r-lg)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)]">
          <div className="flex items-start justify-between !mb-2">
            <span className="text-base font-bold text-[var(--text-primary)]">{meta.label}</span>
            <span
              className="text-[9px] font-bold tracking-widest !px-2 !py-1 rounded-full border"
              style={{
                color: isPro ? 'var(--gold-30)' : 'var(--text-muted)',
                borderColor: isPro ? 'var(--gold-30)' : 'var(--border-default)',
                background: isPro ? 'var(--gold-glow)' : 'transparent',
              }}
            >
              {meta.badge}
            </span>
          </div>
          <p className="text-xs text-[var(--text-secondary)] !mb-3">{meta.desc}</p>
          {!isPro && (
            <button
              onClick={() => (window.location.href = '/plans')}
              className="w-full !py-2.5 text-sm font-semibold text-center rounded-[var(--r-md)] transition-all cursor-pointer"
              style={{ background: 'linear-gradient(135deg, var(--gold-40), var(--gold-30))', color: '#07070F' }}
            >
              Upgrade plan
            </button>
          )}
        </div>
      </section>

      {/* USAGE THIS MONTH */}
      <section>
        <h3 className="text-[10px] font-semibold text-[var(--text-muted)] uppercase tracking-[0.12em] !mb-3">
          Usage This Month
        </h3>
        <div className="flex flex-col gap-2">
          <StatBar label="Projects"            used={projectCount} max={meta.maxProjects}    color="#4ade80" />
          <StatBar label="Renders this month"  used={rendersUsed}  max={meta.monthlyRenders} color="#4ade80" />
          <StatBar label="Storage used"        used={storageUsed}  max={meta.storageLimitGb} color="#4ade80" unit="GB" />
          <StatBar label="AI credits"           used={aiCreditsUsed} max={aiCreditsMax}          color="var(--gold-30)" />
        </div>
      </section>

    </div>
  );
}

function TeamTab() {
  return (
    <div className="flex flex-col items-center justify-center !py-16 gap-3">
      {/* <Users className="size-10 text-[var(--text-muted)] opacity-40" /> */}
      <p className="text-sm font-medium text-[var(--text-secondary)]">Team collaboration</p>
      <p className="text-xs text-[var(--text-muted)] text-center max-w-[220px]">
        Invite team members to collaborate on projects. Available on Pro plan.
      </p>
    </div>
  );
}

// ── Main modal ────────────────────────────────────────────────────────────────

export function ProfileModal({ open, onOpenChange }: ProfileModalProps) {
  const router = useRouter();
  const { data: session } = useSession();
  const user = session?.user as any;

  async function handleSignOut() {
    await signOut();
    onOpenChange(false);
    router.push('/sign-in');
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[600px] !p-0 overflow-hidden">
        {/* Header */}
        <DialogHeader className="flex-row items-center justify-between !px-6 !py-4 border-b border-[var(--border-subtle)] !space-y-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: 'var(--bg-elevated)' }}>
              <span className="text-[var(--text-secondary)]" style={{ fontSize: 14 }}>⊙</span>
            </div>
            <DialogTitle className="text-base font-bold text-[var(--text-primary)]">Account</DialogTitle>
          </div>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-1.5 !px-3 !py-1.5 rounded-[var(--r-sm)] text-xs font-semibold transition-all cursor-pointer"
            style={{
              color: 'var(--error)',
              border: '1px solid var(--error)',
              background: 'var(--error-bg)',
            }}
          >
            <LogOut className="size-3.5" />
            Logout
          </button>
        </DialogHeader>

        <Tabs defaultValue="settings" className="flex flex-col">
          {/* Tab bar */}
          <TabsList
            variant="line"
            className="flex border-b border-[var(--border-subtle)] rounded-none !pb-0 h-auto gap-0 !px-6"
          >
            {[
              { value: 'settings', icon: Settings,  label: 'Settings' },
              { value: 'usage',    icon: BarChart2,  label: 'Usage' },
            ].map(({ value, icon: Icon, label }) => (
              <TabsTrigger
                key={value}
                value={value}
                className="flex items-center gap-1.5 !pb-3 !pt-3 !px-1 !mr-6 text-xs font-medium rounded-none after:!bg-[var(--gold-30)] data-active:text-[var(--gold-30)] dark:data-active:!border-transparent text-[var(--text-muted)] hover:text-[var(--text-secondary)] transition-colors"
              >
                <Icon className="size-3.5" />
                {label}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* Tab content — scrollable */}
          <div className="overflow-y-auto" style={{ maxHeight: 'calc(80vh - 120px)' }}>
            <TabsContent value="settings" className="!m-0 !px-6 !py-5">
              <SettingsTab user={user} onSignOut={handleSignOut} />
            </TabsContent>
            <TabsContent value="usage" className="!m-0 !px-6 !py-5">
              <UsageTab user={user} />
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
