'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/lib/auth-client';
import { api } from '@/lib/api';
import { WorkspaceSideNav } from '@/components/workspace/WorkspaceSideNav';
import { PricingPlans } from '@/components/workspace/PricingPlans';

export default function PlansPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const currentPlan = (session?.user as any)?.plan ?? 'free';

  // Redirects to the hosted checkout. If the user isn't signed in, bounce them
  // to /sign-in first — the server will reject an anonymous checkout anyway.
  async function handleSelectPlan(plan: 'basic' | 'pro') {
    if (!session?.user) {
      router.push('/sign-in');
      return;
    }
    const { url } = await api.billing.createCheckout(plan);
    window.location.href = url;
  }

  return (
    <div style={{ display: 'flex', height: '100vh', background: 'var(--bg-canvas)', overflow: 'hidden' }}>
      <WorkspaceSideNav />

      <main style={{ flex: 1, overflowY: 'auto', padding: '40px 0' }}>
        <div style={{ maxWidth: 900, margin: '0 auto', padding: '0 32px' }}>
          <button
            onClick={() => router.back()}
            className="flex items-center gap-1.5 text-sm !mb-8 transition-colors"
            style={{ color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
          >
            ← Back
          </button>

          <PricingPlans currentPlan={currentPlan} onSelectPlan={handleSelectPlan} />
        </div>
      </main>
    </div>
  );
}
