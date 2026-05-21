'use client';

import React from 'react';
import { LogOut, Settings, BarChart2, User, CreditCard, Bell } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { signOut, useSession } from '@/lib/auth-client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';

interface ProfileModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function getInitials(name?: string, email?: string): string {
  if (name) {
    return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
  }
  if (email) return email[0].toUpperCase();
  return 'U';
}

function SettingsTab({ user }: { user: any }) {
  return (
    <div className="flex flex-col gap-6">
      {/* Profile info */}
      <section>
        <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider !mb-3">
          Profile
        </h3>
        <div className="flex items-center gap-4 !p-4 rounded-[var(--r-lg)] bg-[var(--bg-card)] border border-[var(--border-subtle)]">
          <Avatar size="lg">
            <AvatarImage src={user?.image} />
            <AvatarFallback
              className="bg-gradient-to-br from-[var(--gold-40)] to-[var(--gold-50)] text-[#07070F] font-semibold"
            >
              {getInitials(user?.name, user?.email)}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              {user?.name || 'Anonymous'}
            </span>
            <span className="text-xs text-[var(--text-secondary)]">{user?.email}</span>
          </div>
        </div>
      </section>

      {/* Preferences */}
      <section>
        <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">
          Preferences
        </h3>
        <div className="flex flex-col gap-2">
          {[
            { icon: Bell, label: 'Email notifications', sublabel: 'Render complete, project updates' },
            { icon: CreditCard, label: 'Billing & Plan', sublabel: user?.plan === 'pro' ? 'Pro Plan' : 'Basic Plan' },
          ].map(({ icon: Icon, label, sublabel }) => (
            <button
              key={label}
              className="flex items-center gap-3 w-full !p-3 rounded-[var(--r-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-default)] hover:bg-[var(--bg-card)] transition-all text-left cursor-pointer"
            >
              <Icon className="size-4 text-[var(--text-muted)] shrink-0" />
              <div className="flex flex-col gap-0.5">
                <span className="text-sm text-[var(--text-primary)]">{label}</span>
                <span className="text-xs text-[var(--text-secondary)]">{sublabel}</span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

function UsageTab({ user }: { user: any }) {
  const isPro = user?.plan === 'pro';
  const usageStats = [
    { label: 'Projects', value: '—', max: isPro ? 'Unlimited' : '5' },
    { label: 'Renders this month', value: '—', max: isPro ? 'Unlimited' : '10' },
    { label: 'Storage used', value: '—', max: isPro ? '50 GB' : '2 GB' },
  ];

  return (
    <div className="flex flex-col gap-6">
      {/* Plan */}
      <section>
        <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-3">
          Current Plan
        </h3>
        <div className="!p-4 rounded-[var(--r-lg)] bg-[var(--bg-card)] border border-[var(--border-subtle)]">
          <div className="flex items-center justify-between !mb-2">
            <span className="text-sm font-semibold text-[var(--text-primary)]">
              {isPro ? 'Pro Plan' : 'Basic Plan'}
            </span>
            <Badge variant={isPro ? 'gold' : 'outline'}>
              {isPro ? 'Active' : 'Free Tier'}
            </Badge>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            {isPro
              ? 'Full access to all features, unlimited renders and projects.'
              : 'Limited to 5 projects and 10 renders per month.'}
          </p>
          {!isPro && (
            <button className="!mt-3 w-full !py-2 text-xs font-semibold rounded-[var(--r-sm)] bg-gradient-to-br from-[var(--gold-30)] to-[var(--gold-40)] text-[#07070F] hover:from-[var(--gold-20)] hover:to-[var(--gold-30)] transition-all">
              Upgrade to Pro
            </button>
          )}
        </div>
      </section>

      {/* Stats */}
      <section>
        <h3 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider !mb-3">
          Usage This Month
        </h3>
        <div className="flex flex-col gap-2">
          {usageStats.map(({ label, value, max }) => (
            <div
              key={label}
              className="flex items-center justify-between !p-3 rounded-[var(--r-md)] bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
            >
              <span className="text-sm text-[var(--text-secondary)]">{label}</span>
              <span className="text-sm font-medium text-[var(--text-primary)]">
                {value} <span className="text-[var(--text-muted)] font-normal">/ {max}</span>
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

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
      <DialogContent className="max-w-[480px]">
        <DialogHeader className='!p-6'>
          <div className="flex items-center gap-2">
            <User className="size-4 text-[var(--text-muted)]" />
            <DialogTitle>Account</DialogTitle>
          </div>
          <button
            onClick={handleSignOut}
            className="flex items-center gap-1.5 !px-3 !py-1.5 rounded-[var(--r-sm)] text-xs font-semibold text-[var(--error)] border border-[var(--error)] bg-[var(--error-bg)] hover:bg-red-500/20 transition-all cursor-pointer"
          >
            <LogOut className="size-3.5" />
            Logout
          </button>
        </DialogHeader>

        <div className="!px-6 !pt-4 !pb-6">
          <Tabs defaultValue="settings">
            <TabsList
              variant="line"
              className="w-full !mb-5 border-b border-[var(--border-subtle)] rounded-none !pb-0 h-auto gap-0"
            >
              <TabsTrigger
                value="settings"
                className="flex items-center gap-1.5 !pb-2.5 !px-1 !mr-4 text-xs rounded-none border-b-2 border-transparent data-active:border-[var(--gold-30)] data-active:text-[var(--gold-30)]"
              >
                <Settings className="size-3.5" />
                Settings
              </TabsTrigger>
              <TabsTrigger
                value="usage"
                className="flex items-center gap-1.5 !pb-2.5 !px-1 text-xs rounded-none border-b-2 border-transparent data-active:border-[var(--gold-30)] data-active:text-[var(--gold-30)]"
              >
                <BarChart2 className="size-3.5" />
                Usage
              </TabsTrigger>
            </TabsList>

            <TabsContent value="settings">
              <SettingsTab user={user} />
            </TabsContent>
            <TabsContent value="usage">
              <UsageTab user={user} />
            </TabsContent>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
