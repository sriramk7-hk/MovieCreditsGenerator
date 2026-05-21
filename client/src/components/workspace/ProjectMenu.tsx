'use client';

import React from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Film, Plus } from 'lucide-react';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';

interface Project {
  _id: string;
  projectName: string;
  videos?: { _id: string }[];
}

interface ProjectMenuProps {
  projects: Project[];
  onNewProject: () => void;
}

function getProjectInitials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

export function ProjectMenu({ projects, onNewProject }: ProjectMenuProps) {
  const router = useRouter();
  const pathname = usePathname();

  function navigateToProject(project: Project) {
    const firstVideo = project.videos?.[0];
    if (firstVideo) {
      router.push(`/editor/${project._id}/${firstVideo._id}`);
    }
  }

  return (
    <TooltipProvider>
      <div className="flex flex-col items-center gap-1 !px-2 flex-1 overflow-y-auto !py-2">

        {/* New project button */}
        <Tooltip>
          <TooltipTrigger
            onClick={onNewProject}
            className="flex items-center justify-center w-11 h-11 rounded-[var(--r-md)] border border-dashed border-[var(--border-default)] text-[var(--text-muted)] hover:border-[var(--gold-40)] hover:text-[var(--gold-30)] hover:bg-[var(--gold-glow)] transition-all duration-200 cursor-pointer bg-transparent"
          >
            <Plus className="size-4" />
          </TooltipTrigger>
          <TooltipContent side="right">New Project</TooltipContent>
        </Tooltip>

        {/* Divider */}
        {projects.length > 0 && (
          <div className="w-6 h-px bg-[var(--border-subtle)] my-1" />
        )}

        {/* Project list */}
        {projects.map((project) => {
          const isActive = pathname.includes(project._id);
          const initials = getProjectInitials(project.projectName);

          return (
            <Tooltip key={project._id}>
              <TooltipTrigger
                onClick={() => navigateToProject(project)}
                className={`
                  group relative flex items-center justify-center w-11 h-11
                  rounded-[var(--r-md)] transition-all duration-200 cursor-pointer bg-transparent
                  ${isActive
                    ? 'bg-[var(--gold-glow)] border border-[var(--border-gold)] text-[var(--gold-20)]'
                    : 'border border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] hover:border-[var(--border-subtle)]'
                  }
                `}
              >
                {/* Active indicator pill */}
                {isActive && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 rounded-r-full bg-[var(--gold-30)]" />
                )}
                <div className="flex items-center justify-center">
                  {project.videos && project.videos.length > 0 ? (
                    <span className="text-[10px] font-bold tracking-tight leading-none">
                      {initials}
                    </span>
                  ) : (
                    <Film className="size-4" />
                  )}
                </div>
              </TooltipTrigger>
              <TooltipContent side="right">
                <div className="flex flex-col gap-0.5">
                  <span className="font-medium">{project.projectName}</span>
                  <span className="text-[10px] text-[var(--text-secondary)]">
                    {project.videos?.length ?? 0} deliverable{project.videos?.length !== 1 ? 's' : ''}
                  </span>
                </div>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </TooltipProvider>
  );
}
