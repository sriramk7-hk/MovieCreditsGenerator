'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Separator } from '@/components/ui/separator';
import { ProjectMenu } from './ProjectMenu';
import { ProfileSection } from './ProfileSection';

interface Project {
  _id: string;
  projectName: string;
  videos?: { _id: string }[];
}

interface WorkspaceSideNavProps {
  projects: Project[];
  onNewProject: () => void;
}

function Logo() {
  const router = useRouter();
  return (
    <button
      onClick={() => router.push('/projects')}
      className="flex items-center justify-center w-10 h-10 rounded-[var(--r-md)] bg-gradient-to-br from-[var(--gold-40)] to-[var(--gold-50)] text-[#07070F] text-lg shrink-0 hover:from-[var(--gold-30)] hover:to-[var(--gold-40)] transition-all duration-200 cursor-pointer"
      title="CineCredit — Workspace"
    >
      🎬
    </button>
  );
}

export function WorkspaceSideNav({ projects, onNewProject }: WorkspaceSideNavProps) {
  return (
    <nav
      className="flex flex-col items-center h-full w-[64px] shrink-0"
      style={{
        background: 'var(--bg-overlay)',
        borderRight: '1px solid var(--border-subtle)',
        backdropFilter: 'blur(20px)',
      }}
    >
      {/* Logo */}
      <div className="flex items-center justify-center !pt-4 !pb-3 w-full">
        <Logo />
      </div>

      <Separator className="w-8 bg-[var(--border-subtle)]" />

      {/* Project list — grows to fill space */}
      <ProjectMenu projects={projects} onNewProject={onNewProject} />

      <Separator className="w-8 bg-[var(--border-subtle)]" />

      {/* Profile at the bottom */}
      <ProfileSection />
    </nav>
  );
}
