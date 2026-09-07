'use client';

import React, { useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { ChevronLeft, ChevronRight, FolderOpen, Palette, TrendingUp } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '@/components/ui/tooltip';
import { ProfileSection } from './ProfileSection';

function Logo() {
  const router = useRouter();
  return (
    <button
      onClick={() => router.push('/projects')}
      className="flex items-center justify-center w-10 h-10 rounded-[var(--r-md)] shrink-0 cursor-pointer overflow-hidden"
      title="CineQList — Workspace"
    >
      <img src="/assets/crewlist-logo.png" alt="CineQList" style={{ width: 36, height: 36, objectFit: 'contain' }} />
    </button>
  );
}

export function WorkspaceSideNav() {
  const router = useRouter();
  const pathname = usePathname();
  const [expanded, setExpanded] = useState(false);

  const isActive = (path: string) => pathname?.startsWith(path) ?? false;

  return (
    <>
      <nav
        className={`flex flex-col h-full shrink-0 transition-[width] duration-200 overflow-hidden ${
          expanded ? 'w-[220px]' : 'w-[64px]'
        }`}
        style={{
          background: 'var(--bg-overlay)',
          borderRight: '1px solid var(--border-subtle)',
          backdropFilter: 'blur(20px)',
        }}
      >
        {/* Logo + toggle header */}
        {expanded ? (
          <div className="flex items-center h-[56px] shrink-0 !px-3 gap-2">
            <Logo />
            <span className="text-sm font-semibold text-[var(--text-primary)] truncate flex-1 !ml-1">
              CineQList
            </span>
            <button
              onClick={() => setExpanded(false)}
              className="flex items-center justify-center w-8 h-8 rounded-[var(--r-md)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-all duration-200 shrink-0"
              title="Collapse sidebar"
            >
              <ChevronLeft className="size-4" />
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center shrink-0 !pt-4 !pb-2 gap-2">
            <Logo />
            <button
              onClick={() => setExpanded(true)}
              className="flex items-center justify-center w-8 h-8 rounded-[var(--r-md)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-all duration-200"
              title="Expand sidebar"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        )}

        <Separator
          className={`bg-[var(--border-subtle)] shrink-0 ${
            expanded ? '!mx-3' : 'w-8 self-center'
          }`}
        />

        {/* Nav items */}
        <TooltipProvider>
          <div
            className={`flex flex-col gap-1 !px-2 flex-1 !py-2 ${
              expanded ? 'w-full' : 'items-center'
            }`}
          >
            {expanded ? (
              <>
                <button
                  onClick={() => router.push('/projects')}
                  className={`flex items-center gap-3 w-full h-10 !px-3 rounded-[var(--r-md)] border transition-all duration-200 ${
                    isActive('/projects')
                      ? 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <FolderOpen className="size-4 shrink-0" />
                  <span className="text-sm font-medium">Projects</span>
                </button>
                <button
                  onClick={() => router.push('/templates')}
                  className={`flex items-center gap-3 w-full h-10 !px-3 rounded-[var(--r-md)] border transition-all duration-200 ${
                    isActive('/templates')
                      ? 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Palette className="size-4 shrink-0" />
                  <span className="text-sm font-medium">Templates</span>
                </button>
                <button
                  onClick={() => router.push('/renders')}
                  className={`flex items-center gap-3 w-full h-10 !px-3 rounded-[var(--r-md)] border transition-all duration-200 ${
                    isActive('/renders')
                      ? 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                      : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <TrendingUp className="size-4 shrink-0" />
                  <span className="text-sm font-medium">Renders</span>
                </button>
              </>
            ) : (
              <>
                <Tooltip>
                  <TooltipTrigger
                    onClick={() => router.push('/projects')}
                    className={`flex items-center justify-center w-11 h-11 rounded-[var(--r-md)] border transition-all duration-200 cursor-pointer bg-transparent ${
                      isActive('/projects')
                        ? 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] hover:border-[var(--border-subtle)]'
                    }`}
                  >
                    <FolderOpen className="size-5" />
                  </TooltipTrigger>
                  <TooltipContent side="right">Projects</TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger
                    onClick={() => router.push('/templates')}
                    className={`flex items-center justify-center w-11 h-11 rounded-[var(--r-md)] border transition-all duration-200 cursor-pointer bg-transparent ${
                      isActive('/templates')
                        ? 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] hover:border-[var(--border-subtle)]'
                    }`}
                  >
                    <Palette className="size-5" />
                  </TooltipTrigger>
                  <TooltipContent side="right">Templates</TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger
                    onClick={() => router.push('/renders')}
                    className={`flex items-center justify-center w-11 h-11 rounded-[var(--r-md)] border transition-all duration-200 cursor-pointer bg-transparent ${
                      isActive('/renders')
                        ? 'bg-[var(--bg-elevated)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                        : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)] hover:border-[var(--border-subtle)]'
                    }`}
                  >
                    <TrendingUp className="size-5" />
                  </TooltipTrigger>
                  <TooltipContent side="right">Renders</TooltipContent>
                </Tooltip>
              </>
            )}
          </div>
        </TooltipProvider>

        <Separator
          className={`bg-[var(--border-subtle)] shrink-0 ${
            expanded ? '!mx-3' : 'w-8 self-center'
          }`}
        />

        {/* Profile at the bottom */}
        <ProfileSection expanded={expanded} />
      </nav>
    </>
  );
}
