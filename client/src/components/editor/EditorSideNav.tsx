'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { List, Palette, ChevronLeft, ChevronRight, Upload, LayoutGrid } from 'lucide-react';
import { VirtualizedCreditList } from './VirtualizedCreditList';
import { TemplateFinder } from './TemplateFinder';
import { CreditFlowModal } from './CreditFlowModal';
import { UploadsPanel } from './UploadsPanel';
import { ElementsPanel } from './ElementsPanel';
import { useCreditsStore } from '../../store/creditsStore';
import { Button } from '@/components/ui/button';

type Tab = 'credits' | 'templates' | 'uploads' | 'elements';

export function EditorSideNav() {
  const [activeTab, setActiveTab] = useState<Tab | null>('credits');
  const [hoverTab, setHoverTab] = useState<Tab | null>(null);
  const [isFlowModalOpen, setIsFlowModalOpen] = useState(false);
  const { schema } = useCreditsStore();

  const tabs = [
    { id: 'credits' as const,   icon: List,        label: 'Credits List' },
    { id: 'templates' as const, icon: Palette,     label: 'Templates'    },
    { id: 'uploads' as const,   icon: Upload,      label: 'Uploads'      },
    { id: 'elements' as const,  icon: LayoutGrid,  label: 'Elements'     },
  ];

  const currentTab = hoverTab || activeTab;

  return (
    <div className="flex h-full relative z-20">
      {/* Icon Bar */}
      <div className="w-[72px] flex flex-col items-center !py-4 gap-4 bg-[var(--bg-overlay)] border-r border-[var(--border-subtle)] backdrop-blur-xl z-30">

        <div className="mt-auto">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setActiveTab(activeTab ? null : 'credits')}
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            {activeTab ? <ChevronLeft className="!w-6 !h-6" /> : <ChevronRight className="!w-6 !h-6" />}
          </Button>
        </div>
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          const isHovered = hoverTab === tab.id;

          return (
            <button
              key={tab.id}
              onMouseEnter={() => setHoverTab(tab.id)}
              onMouseLeave={() => setHoverTab(null)}
              onClick={() => setActiveTab(activeTab === tab.id ? null : tab.id)}
              className={`
                group relative flex flex-col items-center justify-center w-14 h-14 transition-all duration-300
                ${isActive || isHovered ? 'text-[var(--gold-30)]' : 'text-[var(--text-muted)]'}
              `}
            >
              <Icon className={`w-5 h-5 mb-1 transition-transform duration-300 ${isHovered ? 'scale-110' : ''}`} />
              <span className="text-[9px] font-medium uppercase tracking-tight">{tab.label.split(' ')[0]}</span>
            </button>
          );
        })}
      </div>

      {/* Content Panel */}
      <AnimatePresence mode="wait">
        {(activeTab || hoverTab) && (
          <motion.div
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -20, opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            style={{
              position: activeTab ? 'relative' : 'absolute',
              left: activeTab ? 0 : 72,
              width: 320,
              height: '100%',
              background: 'var(--bg-canvas)',
              borderRight: '1px solid var(--border-subtle)',
              zIndex: activeTab ? 20 : 40,
              boxShadow: activeTab ? 'none' : '20px 0 50px rgba(0,0,0,0.3)',
            }}
            onMouseEnter={() => hoverTab && setHoverTab(hoverTab)}
            onMouseLeave={() => setHoverTab(null)}
          >
            <div className="flex flex-col h-full overflow-hidden">
              <div className="h-14 !px-6 flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-overlay)] backdrop-blur-md">
                <h2 className="text-[13px] font-semibold text-[var(--text-primary)] uppercase tracking-wider">
                  {tabs.find(t => t.id === currentTab)?.label}
                </h2>
                {currentTab === 'credits' && (
                  <div className="flex items-center gap-3">
                    <button onClick={() => setIsFlowModalOpen(true)} className="text-[11px] font-medium text-[var(--gold-30)] bg-transparent border border-[var(--gold-40)] !px-2 !py-1 rounded-[var(--r-xs)] cursor-pointer hover:bg-[var(--gold-glow)] transition-colors">
                      Flow Editor
                    </button>
                    <span className="text-[10px] text-[var(--text-muted)] font-medium bg-[var(--bg-card)] !px-2 !py-0.5 rounded-full border border-[var(--border-subtle)]">
                      {schema?.totalEntries ?? 0}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex-1 overflow-hidden">
                {currentTab === 'credits' && schema && (
                  <div className="h-full flex flex-col">
                    <VirtualizedCreditList schema={schema} />
                  </div>
                )}
                {currentTab === 'templates' && (
                  <TemplateFinder />
                )}
                {currentTab === 'uploads' && <UploadsPanel />}
                {currentTab === 'elements' && <ElementsPanel />}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {isFlowModalOpen && (
        <CreditFlowModal onClose={() => setIsFlowModalOpen(false)} />
      )}
    </div>
  );
}
