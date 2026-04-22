'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useCreditsStore } from '../../store/creditsStore';
import type { TemplateObject, LayoutResult } from '../../types/template.types';
import { getFontFamily } from '@/lib/fonts';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';


export function LivePreview({
  customTemplate,
  customLayout
}: {
  customTemplate?: TemplateObject | null;
  customLayout?: LayoutResult | null;
}) {
  const schema = useCreditsStore((s) => s.schema);
  const template = customTemplate;
  const layout = customLayout;


  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0); // in seconds
  const requestRef = useRef<number | undefined>(undefined);
  const lastTimeRef = useRef<number | undefined>(undefined);

  // Calculate pps early so we can use it in hooks
  const pps = layout?.effectivePps ?? template?.layout?.scrollSpeed ?? 0;

  // Preserve visual scroll position when speed (PPS) changes
  const lastPpsRef = useRef(pps);
  useEffect(() => {
    if (pps !== lastPpsRef.current && lastPpsRef.current !== 0) {
      // Recalculate elapsed so that (elapsed * pps) remains constant
      const scrollPos = elapsed * lastPpsRef.current;
      setElapsed(scrollPos / (pps || 1));
    }
    lastPpsRef.current = pps;
  }, [pps, layout?.totalDurationSeconds]);

  const animate = (time: number) => {
    if (lastTimeRef.current !== undefined) {
      const deltaTime = (time - lastTimeRef.current) / 1000;
      setElapsed((prev) => {
        const next = prev + deltaTime;
        if (layout && next >= layout.totalDurationSeconds) {
          setIsPlaying(false);
          return layout.totalDurationSeconds;
        }
        return next;
      });
    }
    lastTimeRef.current = time;
    requestRef.current = requestAnimationFrame(animate);
  };

  useEffect(() => {
    if (isPlaying) {
      requestRef.current = requestAnimationFrame(animate);
    } else {
      lastTimeRef.current = undefined;
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    }
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [isPlaying, layout]);

  if (!schema || !template) return <div style={{ width: '100%', aspectRatio: '16/9', background: '#000' }} />;

  const currentY = elapsed * pps;
  const columns = layout?.columns ?? template.layout.columns;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', gap: 12 }}>
      {/* Video Canvas Emulator */}
      <div
        style={{
          width: '100%',
          aspectRatio: '16/9',
          background: template.colors.background,
          borderRadius: 'var(--r-md)',
          overflow: 'hidden',
          border: '1px solid var(--border-default)',
          position: 'relative',
        }}
      >
        {/* Playback Controls Overlay */}
        <div style={{ position: 'absolute', bottom: 12, left: 12, zIndex: 10, display: 'flex', gap: 8 }}>
          <Button
            variant="gold"
            size="sm"
            onClick={() => {
              if (elapsed >= (layout?.totalDurationSeconds ?? 0)) setElapsed(0);
              setIsPlaying(!isPlaying);
            }}
            style={{ borderRadius: 'var(--r-full)', padding: '6px 16px', boxShadow: 'var(--shadow-md)' }}
          >
            {isPlaying ? '⏸ Pause' : '▶ Play'}
          </Button>
        </div>

        <div style={{
          position: 'absolute', top: 12, right: 12, zIndex: 10,
          background: 'rgba(0,0,0,0.5)', padding: '2px 8px', borderRadius: 'var(--r-sm)',
          fontSize: 9, color: 'rgba(255,255,255,0.6)', letterSpacing: '0.1em', textTransform: 'uppercase', backdropFilter: 'blur(4px)'
        }}>
          Live Render
        </div>

        {/* Auto Scrolling Content */}
        <div
          style={{
            position: 'absolute',
            width: '100%',
            top: '100%',
            transform: `translateY(-${currentY}px)`,
            textAlign: 'center',
            willChange: 'transform'
          }}
        >
          <div style={{ height: template.spacing.topPadding }} />
          {schema.departments.map(dept => (
            <div key={dept.id}>
              {/* Department Header Spacer */}
              <div style={{ height: template.spacing.departmentGap }} />
              
              <div style={{
                color: dept.styleOverride?.color ?? template.colors.departmentHeader,
                fontFamily: getFontFamily(dept.styleOverride?.fontFamily ?? template.fonts.departmentHeader.family),
                fontWeight: dept.styleOverride?.fontWeight === 'bold' ? 700 : dept.styleOverride?.fontWeight === 'light' ? 300 : template.fonts.departmentHeader.weight,
                fontStyle: template.fonts.departmentHeader.style === 'italic' ? 'italic' : 'normal',
                fontSize: dept.styleOverride?.fontSize ?? 24,
                height: template.spacing.lineHeight,
                lineHeight: `${template.spacing.lineHeight}px`,
                letterSpacing: dept.styleOverride?.letterSpacing ? `${dept.styleOverride.letterSpacing}px` : '0.05em',
                textTransform: (dept.styleOverride?.textTransform as any) ?? 'uppercase'
              }}>
                {dept.name}
              </div>

              {dept.roles.map(role => (
                <div key={role.id}>
                  {role.title && (
                    <>
                      {/* Role Gap */}
                      <div style={{ height: template.spacing.roleGap }} />
                      <div style={{
                        color: role.styleOverride?.color ?? template.colors.roleTitle,
                        fontFamily: getFontFamily(role.styleOverride?.fontFamily ?? template.fonts.roleTitle.family),
                        fontWeight: role.styleOverride?.fontWeight === 'bold' ? 700 : role.styleOverride?.fontWeight === 'light' ? 300 : template.fonts.roleTitle.weight,
                        fontStyle: template.fonts.roleTitle.style === 'italic' ? 'italic' : 'normal',
                        fontSize: role.styleOverride?.fontSize ?? 16,
                        height: template.spacing.lineHeight,
                        lineHeight: `${template.spacing.lineHeight}px`,
                        letterSpacing: role.styleOverride?.letterSpacing ? `${role.styleOverride.letterSpacing}px` : 'normal',
                        textTransform: (role.styleOverride?.textTransform as any) ?? 'none',
                      }}>
                        {role.title}
                      </div>
                    </>
                  )}

                  {/* Entries Grid */}
                  <div style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    maxWidth: columns > 1 ? '85%' : '100%',
                    margin: '0 auto'
                  }}>
                    {role.entries.map((entry, idx) => {
                      const override = entry.styleOverride || {};
                      const isLastInRow = (idx + 1) % columns === 0 || (idx + 1) === role.entries.length;
                      
                      return (
                        <React.Fragment key={entry.id}>
                          <div style={{
                            width: columns > 1 ? `calc(${100 / columns}% - ${template.spacing.entryGap}px)` : '100%',
                            color: override.color ?? template.colors.entryName,
                            fontFamily: getFontFamily(override.fontFamily ?? template.fonts.entryName.family),
                            fontWeight: override.fontWeight === 'bold' ? 700 : override.fontWeight === 'light' ? 300 : template.fonts.entryName.weight,
                            fontSize: override.fontSize ?? 18,
                            height: template.spacing.lineHeight,
                            lineHeight: `${template.spacing.lineHeight}px`,
                            marginRight: columns > 1 && !isLastInRow ? template.spacing.entryGap : 0
                          }}>
                            {entry.name}
                          </div>
                          {/* If it's the last in row, add the entryGap below it */}
                          {isLastInRow && <div style={{ width: '100%', height: template.spacing.entryGap }} />}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ))}
          <div style={{ height: template.spacing.bottomPadding }} />
        </div>
      </div>

      {/* Timeline Scrubber */}
      {layout && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, background: 'var(--bg-elevated)', padding: '10px 16px', borderRadius: 'var(--r-sm)', border: '1px solid var(--border-subtle)' }}>
          <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--gold-20)', width: 45, textAlign: 'right' }}>
            {Math.floor(elapsed / 60)}:{(Math.floor(elapsed % 60)).toString().padStart(2, '0')}
          </span>
          <div style={{ flex: 1 }}>
            <Slider
              value={[elapsed]}
              min={0}
              max={layout.totalDurationSeconds}
              step={0.1}
              onValueChange={(val) => {
                setElapsed(Array.isArray(val) ? val[0] : val);
                if (isPlaying) setIsPlaying(false);
              }}
              className="[&_[data-slot=slider-range]]:bg-[var(--gold-30)] [&_[data-slot=slider-thumb]]:border-[var(--gold-30)]"
            />
          </div>
          <span style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text-muted)', width: 45 }}>
            {Math.floor(layout.totalDurationSeconds / 60)}:{(Math.floor(layout.totalDurationSeconds % 60)).toString().padStart(2, '0')}
          </span>
        </div>
      )}
    </div>
  );
}
