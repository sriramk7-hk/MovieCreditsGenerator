'use client';

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { subscribeWithSelector } from 'zustand/middleware';
import type { CreditSchema, Department, Role, CreditEntry, StyleOverride } from '../types/credit.types';
import type { TemplateObject } from '../types/template.types';

export type SelectedItem = { id: string; type: 'entry' | 'role' | 'dept' } | null;

interface CreditsState {
  schema: CreditSchema | null;
  isLoading: boolean;
  isDirty: boolean;
  selectedItem: SelectedItem;

  // Actions
  setSchema: (schema: CreditSchema) => void;
  setLoading: (loading: boolean) => void;
  setSelectedItem: (item: SelectedItem) => void;
  updateProjectName: (name: string) => void;
  updateEntryStyle: (entryId: string, override: Partial<StyleOverride>) => void;
  updateRoleStyle: (roleId: string, override: Partial<StyleOverride>) => void;
  updateDepartmentStyle: (deptId: string, override: Partial<StyleOverride>) => void;
  clearItemOverride: (id: string, type: 'entry' | 'role' | 'dept') => void;
  updateTemplateModifications: (mods: Partial<TemplateObject>) => void;
  updateEntryName: (entryId: string, name: string) => void;
  reorderDepartment: (fromIndex: number, toIndex: number) => void;
  markClean: () => void;
  reset: () => void;
}

export const useCreditsStore = create<CreditsState>()(
  subscribeWithSelector(
    immer((set) => ({
      schema: null,
      isLoading: false,
      isDirty: false,
      selectedItem: null,

      setSchema: (schema) =>
        set((state) => {
          state.schema = schema;
          state.isDirty = false;
        }),

      setLoading: (loading) =>
        set((state) => {
          state.isLoading = loading;
        }),

      setSelectedItem: (item) =>
        set((state) => {
          state.selectedItem = item;
        }),

      updateProjectName: (name) =>
        set((state) => {
          if (state.schema) {
            state.schema.projectName = name;
            state.isDirty = true;
          }
        }),

      updateEntryStyle: (entryId, override) =>
        set((state) => {
          if (!state.schema) return;
          outer: for (const dept of state.schema.departments) {
            for (const role of dept.roles) {
              const entry = role.entries.find((e) => e.id === entryId);
              if (entry) {
                entry.styleOverride = { ...(entry.styleOverride ?? {}), ...override };
                state.isDirty = true;
                break outer;
              }
            }
          }
        }),

      updateRoleStyle: (roleId, override) =>
        set((state) => {
          if (!state.schema) return;
          outer: for (const dept of state.schema.departments) {
            const role = dept.roles.find((r) => r.id === roleId);
            if (role) {
              role.styleOverride = { ...(role.styleOverride ?? {}), ...override };
              state.isDirty = true;
              break outer;
            }
          }
        }),

      updateDepartmentStyle: (deptId, override) =>
        set((state) => {
          if (!state.schema) return;
          const dept = state.schema.departments.find((d) => d.id === deptId);
          if (dept) {
            dept.styleOverride = { ...(dept.styleOverride ?? {}), ...override };
            state.isDirty = true;
          }
        }),

      clearItemOverride: (id, type) =>
        set((state) => {
          if (!state.schema) return;
          if (type === 'dept') {
            const dept = state.schema.departments.find((d) => d.id === id);
            if (dept) dept.styleOverride = undefined;
          } else if (type === 'role') {
            for (const dept of state.schema.departments) {
              const role = dept.roles.find((r) => r.id === id);
              if (role) {
                role.styleOverride = undefined;
                break;
              }
            }
          } else if (type === 'entry') {
            for (const dept of state.schema.departments) {
              for (const role of dept.roles) {
                const entry = role.entries.find((e) => e.id === id);
                if (entry) {
                  entry.styleOverride = undefined;
                  break;
                }
              }
            }
          }
          state.isDirty = true;
        }),

      updateTemplateModifications: (mods) =>
        set((state) => {
          if (!state.schema) return;
          state.schema.templateModifications = {
            ...(state.schema.templateModifications ?? {}),
            ...mods,
          };
          state.isDirty = true;
        }),

      updateEntryName: (entryId, name) =>
        set((state) => {
          if (!state.schema) return;
          outer: for (const dept of state.schema.departments) {
            for (const role of dept.roles) {
              const entry = role.entries.find((e) => e.id === entryId);
              if (entry) {
                entry.name = name;
                state.isDirty = true;
                break outer;
              }
            }
          }
        }),

      reorderDepartment: (fromIndex, toIndex) =>
        set((state) => {
          if (!state.schema) return;
          const dept = state.schema.departments.splice(fromIndex, 1)[0];
          state.schema.departments.splice(toIndex, 0, dept);
          state.isDirty = true;
        }),

      markClean: () =>
        set((state) => {
          state.isDirty = false;
        }),

      reset: () =>
        set((state) => {
          state.schema = null;
          state.isDirty = false;
          state.selectedItem = null;
        }),
    }))
  )
);

// Selector helpers
export const selectAllEntries = (schema: CreditSchema | null) =>
  schema?.departments.flatMap((d) => d.roles.flatMap((r) => r.entries)) ?? [];

export const selectTotalEntries = (schema: CreditSchema | null) =>
  schema?.departments.reduce(
    (total, d) => total + d.roles.reduce((rt, r) => rt + r.entries.length, 0),
    0
  ) ?? 0;
