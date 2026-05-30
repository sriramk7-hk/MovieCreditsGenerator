'use client';

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type { TemplateObject } from '../types/template.types';

interface TemplateState {
  template: TemplateObject | null;
  availableTemplates: TemplateObject[];
  isLoading: boolean;

  setTemplate: (template: TemplateObject) => void;
  setAvailableTemplates: (templates: TemplateObject[]) => void;
  updateColors: (colors: Partial<TemplateObject['colors']>) => void;
  updateFonts: (fonts: Partial<TemplateObject['fonts']>) => void;
  updateSpacing: (spacing: Partial<TemplateObject['spacing']>) => void;
  updateLayout: (layout: Partial<TemplateObject['layout']>) => void;
  applyPartialTemplate: (partial: Partial<TemplateObject>) => void;
  syncCssVars: (customTemplate?: TemplateObject) => void;
  setLoading: (v: boolean) => void;
}

export const useTemplateStore = create<TemplateState>()(
  immer((set, get) => ({
    template: null,
    availableTemplates: [],
    isLoading: false,

    setTemplate: (template) => set((s) => { s.template = template; }),
    setAvailableTemplates: (templates) => set((s) => { s.availableTemplates = templates as TemplateState['availableTemplates']; }),
    setLoading: (v) => set((s) => { s.isLoading = v; }),

    updateColors: (colors) =>
      set((s) => {
        if (s.template) Object.assign(s.template.colors, colors);
      }),

    updateFonts: (fonts) =>
      set((s) => {
        if (s.template) Object.assign(s.template.fonts, fonts);
      }),

    updateSpacing: (spacing) =>
      set((s) => {
        if (s.template) Object.assign(s.template.spacing, spacing);
      }),

    updateLayout: (layout) =>
      set((s) => {
        if (s.template) Object.assign(s.template.layout, layout);
      }),

    applyPartialTemplate: (partial) =>
      set((s) => {
        if (!s.template) return;
        if (partial.colors) Object.assign(s.template.colors, partial.colors);
        if (partial.fonts) Object.assign(s.template.fonts, partial.fonts);
        if (partial.spacing) Object.assign(s.template.spacing, partial.spacing);
        if (partial.layout) Object.assign(s.template.layout, partial.layout);
        if (partial.name) s.template.name = partial.name;
      }),

    /**
     * Push all template values into CSS Custom Properties for instant
     * preview updates without a full React re-render.
     */
    syncCssVars: (customTemplate) => {
      const template = customTemplate || get().template;
      if (!template || typeof document === 'undefined') return;

      const root = document.documentElement;
      root.style.setProperty('--credit-bg', template.colors.background);
      root.style.setProperty('--credit-text-color', template.colors.entryName);
      root.style.setProperty('--credit-role-color', template.colors.roleTitle);
      root.style.setProperty('--credit-dept-color', template.colors.departmentHeader);
      root.style.setProperty('--credit-font-family', `'${template.fonts.entryName.fontFamily}', serif`);
      root.style.setProperty('--credit-line-height', String(template.spacing.lineHeight / 16));
    },
  }))
);
