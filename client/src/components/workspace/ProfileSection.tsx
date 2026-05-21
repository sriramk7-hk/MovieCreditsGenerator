'use client';

import React, { useState } from 'react';
import { useSession } from '@/lib/auth-client';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { ProfileModal } from './ProfileModal';

function getInitials(name?: string, email?: string): string {
  if (name) {
    return name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2);
  }
  if (email) return email[0].toUpperCase();
  return 'U';
}

export function ProfileSection() {
  const { data: session } = useSession();
  const [modalOpen, setModalOpen] = useState(false);
  const user = session?.user as any;

  return (
    <>
      <div className="px-3 pb-4">
        <button
          onClick={() => setModalOpen(true)}
          className="group relative flex items-center justify-center w-full !p-1 rounded-[var(--r-lg)] hover:bg-[var(--bg-elevated)] transition-all duration-200 cursor-pointer"
          title="Account & Settings"
        >
          <Avatar size="default" className="ring-2 ring-transparent group-hover:ring-[var(--border-gold)] transition-all duration-200">
            <AvatarImage src={user?.image} />
            <AvatarFallback className="bg-gradient-to-br from-[var(--gold-40)] to-[var(--gold-50)] text-[#07070F] text-xs font-bold">
              {getInitials(user?.name, user?.email)}
            </AvatarFallback>
          </Avatar>
        </button>
      </div>

      <ProfileModal open={modalOpen} onOpenChange={setModalOpen} />
    </>
  );
}
