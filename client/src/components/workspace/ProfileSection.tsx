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

interface ProfileSectionProps {
  expanded?: boolean;
}

export function ProfileSection({ expanded = false }: ProfileSectionProps) {
  const { data: session } = useSession();
  const [modalOpen, setModalOpen] = useState(false);
  const user = session?.user as any;

  return (
    <>
      <div className={`${expanded ? '!px-3 !pb-4 w-full' : '!px-3 !pb-4'}`}>
        <button
          onClick={() => setModalOpen(true)}
          className={`group relative flex items-center ${
            expanded ? 'gap-3 w-full !px-1' : 'justify-center w-full'
          } !p-1 rounded-[var(--r-lg)] hover:bg-[var(--bg-elevated)] transition-all duration-200 cursor-pointer`}
          title="Account & Settings"
        >
          <Avatar
            size="default"
            className="ring-2 ring-transparent group-hover:ring-[var(--border-gold)] transition-all duration-200 shrink-0"
          >
            <AvatarImage src={user?.image} />
            <AvatarFallback className="bg-gradient-to-br from-[var(--gold-40)] to-[var(--gold-50)] text-[#07070F] text-xs font-bold">
              {getInitials(user?.name, user?.email)}
            </AvatarFallback>
          </Avatar>
          {expanded && (
            <div className="flex flex-col min-w-0 text-left">
              <span className="text-xs font-medium text-[var(--text-primary)] truncate leading-tight">
                {user?.name || 'User'}
              </span>
              <span className="text-[10px] text-[var(--text-muted)] truncate leading-tight">
                {user?.email}
              </span>
            </div>
          )}
        </button>
      </div>

      <ProfileModal open={modalOpen} onOpenChange={setModalOpen} />
    </>
  );
}
