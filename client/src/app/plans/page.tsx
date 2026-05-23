'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from '@/lib/auth-client';
import { WorkspaceSideNav } from '@/components/workspace/WorkspaceSideNav';
import { PricingPlans } from '@/components/workspace/PricingPlans';

export default function PlansPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const currentPlan = (session?.user as any)?.plan ?? 'free';

  async function handleUpgrade(plan: 'basic' | 'pro') {
    // TODO: wire to Stripe checkout when keys are configured
    // const res = await fetch(`${process.env.NEXT_PUBLIC_SERVER_URL}/api/billing/checkout`, {
    //   method: 'POST', credentials: 'include', body: JSON.stringify({ plan }),
    //   headers: { 'Content-Type': 'application/json' },
    // });
    // const json = await res.json();
    // if (json.data?.url) window.location.href = json.data.url;
    void plan;
    alert('Stripe billing coming soon. Configure STRIPE_SECRET_KEY to enable.');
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

          <PricingPlans currentPlan={currentPlan} onUpgrade={handleUpgrade} />
        </div>
      </main>
    </div>
  );
}
