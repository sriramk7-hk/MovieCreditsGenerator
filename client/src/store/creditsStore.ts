'use client';

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { subscribeWithSelector } from 'zustand/middleware';
import type { CreditSchema } from '@shared/types/credit.types';
import { generateObjectId } from '@shared/utils/positionUtils';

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
  updateEntryName: (entryId: string, name: string) => void;
  updateRoleTitle: (roleId: string, title: string) => void;
  updateDepartmentName: (deptId: string, name: string) => void;
  updateEntryImageUrl: (entryId: string, url: string) => void;
  updateEntryCharacterName: (entryId: string, characterName: string) => void;
  
  addEntry: (roleId: string, name: string) => void;
  deleteEntry: (entryId: string) => void;
  addRole: (deptId: string, title: string) => void;
  deleteRole: (roleId: string) => void;
  addDepartment: (name: string) => void;
  deleteDepartment: (deptId: string) => void;

  toggleRoleLayout: (roleId: string) => void;
  setRoleLayout: (roleId: string, layoutType: 'inline' | 'block') => void;
  reorderRole: (draggedId: string, targetId: string, position: 'before' | 'after') => void;
  addImageEntry: (roleId: string, imageUrl: string) => void;

  moveItem: (draggedId: string, targetId: string, type: 'entry' | 'role' | 'dept') => void;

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

      updateEntryName: (entryId, name) =>
        set((state) => {
          if (!state.schema) return;
          outer: for (const dept of state.schema.departments) {
            for (const role of dept.roles) {
              const entry = role.entries.find((e) => (e._id || e.id) === entryId);
              if (entry) {
                entry.name = name;
                state.isDirty = true;
                break outer;
              }
            }
          }
        }),

      updateRoleTitle: (roleId, title) =>
        set((state) => {
          if (!state.schema) return;
          outer: for (const dept of state.schema.departments) {
            const role = dept.roles.find((r) => (r._id || r.id) === roleId);
            if (role) {
              role.title = title;
              state.isDirty = true;
              break outer;
            }
          }
        }),

      updateDepartmentName: (deptId, name) =>
        set((state) => {
          if (!state.schema) return;
          const dept = state.schema.departments.find(d => (d._id || d.id) === deptId);
          if (dept) {
            dept.name = name;
            state.isDirty = true;
          }
        }),

      updateEntryImageUrl: (entryId, url) =>
        set((state) => {
          if (!state.schema) return;
          outer: for (const dept of state.schema.departments) {
            for (const role of dept.roles) {
              const entry = role.entries.find((e) => (e._id || e.id) === entryId);
              if (entry && entry.type === 'image') {
                entry.imageUrl = url;
                state.isDirty = true;
                break outer;
              }
            }
          }
        }),

      updateEntryCharacterName: (entryId, characterName) =>
        set((state) => {
          if (!state.schema) return;
          outer: for (const dept of state.schema.departments) {
            for (const role of dept.roles) {
              const entry = role.entries.find((e) => (e._id || e.id) === entryId);
              if (entry) {
                entry.characterName = characterName;
                state.isDirty = true;
                break outer;
              }
            }
          }
        }),

      addEntry: (roleId, name) =>
        set((state) => {
          if (!state.schema) return;
          for (const dept of state.schema.departments) {
            const role = dept.roles.find((r) => (r._id || r.id) === roleId);
            if (role) {
              const newId = generateObjectId();
              role.entries.push({ _id: newId, id: newId, name });
              state.schema.totalEntries += 1;
              state.isDirty = true;
              return;
            }
          }
        }),

      deleteEntry: (entryId) =>
        set((state) => {
          if (!state.schema) return;
          for (const dept of state.schema.departments) {
            for (const role of dept.roles) {
              const idx = role.entries.findIndex(e => (e._id || e.id) === entryId);
              if (idx !== -1) {
                role.entries.splice(idx, 1);
                state.schema.totalEntries -= 1;
                state.isDirty = true;
                return;
              }
            }
          }
        }),

      addRole: (deptId, title) =>
        set((state) => {
          if (!state.schema) return;
          const dept = state.schema.departments.find(d => (d._id || d.id) === deptId);
          if (dept) {
            const newRoleId = generateObjectId();
            dept.roles.push({
              _id: newRoleId,
              id: newRoleId,
              title,
              order: dept.roles.length,
              entries: []
            });
            state.isDirty = true;
          }
        }),

      deleteRole: (roleId) =>
        set((state) => {
          if (!state.schema) return;
          for (const dept of state.schema.departments) {
            const idx = dept.roles.findIndex(r => (r._id || r.id) === roleId);
            if (idx !== -1) {
              const removedEntriesCount = dept.roles[idx].entries.length;
              dept.roles.splice(idx, 1);
              state.schema.totalEntries -= removedEntriesCount;
              state.isDirty = true;
              return;
            }
          }
        }),

      addDepartment: (name) =>
        set((state) => {
          if (!state.schema) return;
          const newDeptId = generateObjectId();
          state.schema.departments.push({
            _id: newDeptId,
            id: newDeptId,
            name,
            order: state.schema.departments.length,
            roles: []
          });
          state.isDirty = true;
        }),

      deleteDepartment: (deptId) =>
        set((state) => {
          if (!state.schema) return;
          const idx = state.schema.departments.findIndex(d => (d._id || d.id) === deptId);
          if (idx !== -1) {
            const removedEntriesCount = state.schema.departments[idx].roles.reduce((acc, r) => acc + r.entries.length, 0);
            state.schema.departments.splice(idx, 1);
            state.schema.totalEntries -= removedEntriesCount;
            state.isDirty = true;
          }
        }),

      toggleRoleLayout: (roleId) =>
        set((state) => {
          if (!state.schema) return;
          for (const dept of state.schema.departments) {
            const role = dept.roles.find((r) => (r._id || r.id) === roleId);
            if (role) {
              role.layoutType = role.layoutType === 'inline' ? 'block' : 'inline';
              state.isDirty = true;
              return;
            }
          }
        }),

      setRoleLayout: (roleId, layoutType) =>
        set((state) => {
          if (!state.schema) return;
          for (const dept of state.schema.departments) {
            const role = dept.roles.find((r) => (r._id || r.id) === roleId);
            if (role) {
              role.layoutType = layoutType;
              state.isDirty = true;
              return;
            }
          }
        }),

      reorderRole: (draggedId, targetId, position) =>
        set((state) => {
          if (!state.schema || draggedId === targetId) return;
          for (const dept of state.schema.departments) {
            const dragIdx = dept.roles.findIndex(r => (r._id || r.id) === draggedId);
            const targetIdx = dept.roles.findIndex(r => (r._id || r.id) === targetId);
            if (dragIdx !== -1 && targetIdx !== -1) {
              const [dragged] = dept.roles.splice(dragIdx, 1);
              const insertIdx = dept.roles.findIndex(r => (r._id || r.id) === targetId);
              dept.roles.splice(position === 'before' ? insertIdx : insertIdx + 1, 0, dragged);
              state.isDirty = true;
              return;
            }
          }
        }),

      addImageEntry: (roleId, imageUrl) =>
        set((state) => {
          if (!state.schema) return;
          for (const dept of state.schema.departments) {
            const role = dept.roles.find((r) => (r._id || r.id) === roleId);
            if (role) {
              role.title = '';
              const newImgId = generateObjectId();
              role.entries.push({ _id: newImgId, id: newImgId, type: 'image', name: 'Production Logo', imageUrl });
              state.schema.totalEntries += 1;
              state.isDirty = true;
              return;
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

      moveItem: (draggedId, targetId, type) => set((state) => {
        if (!state.schema || draggedId === targetId) return;
        
        if (type === 'dept') {
          const dragIdx = state.schema.departments.findIndex(d => (d._id || d.id) === draggedId);
          const targetIdx = state.schema.departments.findIndex(d => (d._id || d.id) === targetId);
          if (dragIdx !== -1 && targetIdx !== -1) {
            const [dragged] = state.schema.departments.splice(dragIdx, 1);
            state.schema.departments.splice(targetIdx, 0, dragged);
            state.isDirty = true;
          }
        } else if (type === 'role') {
          // We currently only support reordering within the SAME department for simplicity.
          for (const dept of state.schema.departments) {
            const dragIdx = dept.roles.findIndex(r => (r._id || r.id) === draggedId);
            const targetIdx = dept.roles.findIndex(r => (r._id || r.id) === targetId);
            if (dragIdx !== -1 && targetIdx !== -1) {
              const [dragged] = dept.roles.splice(dragIdx, 1);
              dept.roles.splice(targetIdx, 0, dragged);
              state.isDirty = true;
              return;
            }
          }
        } else if (type === 'entry') {
          // Reorder within the SAME role
          for (const dept of state.schema.departments) {
            for (const role of dept.roles) {
              const dragIdx = role.entries.findIndex(e => (e._id || e.id) === draggedId);
              const targetIdx = role.entries.findIndex(e => (e._id || e.id) === targetId);
              if (dragIdx !== -1 && targetIdx !== -1) {
                const [dragged] = role.entries.splice(dragIdx, 1);
                role.entries.splice(targetIdx, 0, dragged);
                state.isDirty = true;
                return;
              }
            }
          }
        }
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


