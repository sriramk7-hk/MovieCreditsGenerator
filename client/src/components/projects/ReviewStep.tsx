'use client';

import React, { useState, useCallback } from 'react';
import type { ParseResult } from '@shared/types/job.types';
import type { Department, Role, CreditEntry } from '@shared/types/credit.types';
import { InlineEdit } from '@/components/ui/inline-edit';
import { Button } from '@/components/ui/button';

interface ReviewStepProps {
  parseResult: ParseResult;
  onConfirm: (result: ParseResult, projectName: string) => Promise<void>;
  onCancel: () => void;
}

function totalEntries(departments: Department[]): number {
  return departments.reduce((sum, dept) => {
    return sum + dept.roles.reduce((rSum, role) => {
      if ((role as any).itemType === 'text-block') return rSum;
      return rSum + ((role as Role).entries?.length ?? 0);
    }, 0);
  }, 0);
}

export function ReviewStep({ parseResult, onConfirm, onCancel }: ReviewStepProps) {
  const [projectName, setProjectName] = useState(parseResult.projectName);
  const [departments, setDepartments] = useState<Department[]>(parseResult.departments);
  const [selectedDeptIdx, setSelectedDeptIdx] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');

  const selectedDept = departments[selectedDeptIdx];

  // Rename a department
  const renameDept = useCallback(async (idx: number, name: string) => {
    setDepartments((prev) => prev.map((d, i) => i === idx ? { ...d, name } : d));
  }, []);

  // Rename a role title
  const renameRole = useCallback(async (deptIdx: number, roleIdx: number, title: string) => {
    setDepartments((prev) => prev.map((d, di) => {
      if (di !== deptIdx) return d;
      const roles = d.roles.map((r, ri) => ri === roleIdx ? { ...r, title } : r);
      return { ...d, roles };
    }));
  }, []);

  // Rename an entry
  const renameEntry = useCallback(async (deptIdx: number, roleIdx: number, entryIdx: number, name: string) => {
    setDepartments((prev) => prev.map((d, di) => {
      if (di !== deptIdx) return d;
      const roles = d.roles.map((r, ri) => {
        if (ri !== roleIdx || (r as any).itemType === 'text-block') return r;
        const role = r as Role;
        const entries = role.entries.map((e, ei) =>
          ei === entryIdx ? { ...e, name } : e
        );
        return { ...role, entries };
      });
      return { ...d, roles };
    }));
  }, []);

  // Delete an entry
  const deleteEntry = useCallback((deptIdx: number, roleIdx: number, entryIdx: number) => {
    setDepartments((prev) => prev.map((d, di) => {
      if (di !== deptIdx) return d;
      const roles = d.roles.map((r, ri) => {
        if (ri !== roleIdx || (r as any).itemType === 'text-block') return r;
        const role = r as Role;
        const entries = role.entries.filter((_, ei) => ei !== entryIdx);
        return { ...role, entries };
      });
      return { ...d, roles };
    }));
  }, []);

  const handleConfirm = async () => {
    setError('');
    setConfirming(true);
    try {
      await onConfirm({ ...parseResult, departments, projectName }, projectName);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create project');
      setConfirming(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 0 }}>
      {/* Header */}
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        padding: '20px 24px', borderBottom: '1px solid var(--border-subtle)',
        gap: 16,
      }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            Review & Edit — {totalEntries(departments)} crew members
          </p>
          <InlineEdit
            value={projectName}
            onSave={async (v) => setProjectName(v)}
            style={{ fontSize: 22, fontWeight: 700, color: 'var(--text-primary)' }}
            inputStyle={{ fontSize: 22, fontWeight: 700 }}
          />
        </div>
        <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
          <Button variant="secondary" onClick={onCancel} disabled={confirming}>Cancel</Button>
          <Button variant="gold" onClick={handleConfirm} disabled={confirming}>
            {confirming ? 'Creating...' : 'Start Project'}
          </Button>
        </div>
      </div>

      {error && (
        <div style={{
          margin: '12px 24px 0',
          padding: '10px 14px',
          background: 'var(--error-bg)',
          border: '1px solid var(--error)',
          borderRadius: 'var(--r-md)',
          fontSize: 13, color: 'var(--error)',
        }}>
          {error}
        </div>
      )}

      {/* Body: sidebar + content */}
      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', minHeight: 0 }}>
        {/* Department sidebar */}
        <div style={{
          width: 220, flexShrink: 0,
          borderRight: '1px solid var(--border-subtle)',
          overflowY: 'auto',
          padding: '12px 8px',
          display: 'flex', flexDirection: 'column', gap: 2,
        }}>
          <p style={{ fontSize: 10, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', padding: '4px 8px 8px' }}>
            Departments
          </p>
          {departments.map((dept, idx) => {
            const isSelected = idx === selectedDeptIdx;
            const entryCount = dept.roles.reduce((sum, r) => {
              if ((r as any).itemType === 'text-block') return sum;
              return sum + ((r as Role).entries?.length ?? 0);
            }, 0);
            return (
              <button
                key={dept._id ?? dept.id ?? idx}
                onClick={() => setSelectedDeptIdx(idx)}
                style={{
                  width: '100%', textAlign: 'left', padding: '8px 10px',
                  borderRadius: 'var(--r-md)',
                  border: isSelected ? '1px solid var(--border-gold, var(--gold-30))' : '1px solid transparent',
                  background: isSelected ? 'var(--gold-glow)' : 'transparent',
                  cursor: 'pointer',
                  display: 'flex', flexDirection: 'column', gap: 2,
                }}
              >
                <span style={{ fontSize: 13, fontWeight: isSelected ? 600 : 400, color: isSelected ? 'var(--gold-30)' : 'var(--text-primary)' }}>
                  {dept.name}
                </span>
                <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                  {entryCount} {entryCount === 1 ? 'person' : 'people'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Department content */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px 24px' }}>
          {selectedDept ? (
            <>
              <div style={{ marginBottom: 20 }}>
                <InlineEdit
                  value={selectedDept.name}
                  onSave={(name) => renameDept(selectedDeptIdx, name)}
                  style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}
                  inputStyle={{ fontSize: 18, fontWeight: 700 }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                {selectedDept.roles.map((roleOrBlock, roleIdx) => {
                  if ((roleOrBlock as any).itemType === 'text-block') return null;
                  const role = roleOrBlock as Role;
                  return (
                    <div key={role._id ?? role.id ?? roleIdx}>
                      <div style={{ marginBottom: 8 }}>
                        <InlineEdit
                          value={role.title}
                          onSave={(title) => renameRole(selectedDeptIdx, roleIdx, title)}
                          style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.06em' }}
                          inputStyle={{ fontSize: 13, fontWeight: 600 }}
                        />
                      </div>

                      {/* Entry rows */}
                      <div style={{
                        background: 'var(--bg-elevated)',
                        borderRadius: 'var(--r-md)',
                        border: '1px solid var(--border-subtle)',
                        overflow: 'hidden',
                      }}>
                        {role.entries?.length === 0 && (
                          <p style={{ padding: '12px 16px', fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic' }}>
                            No entries
                          </p>
                        )}
                        {role.entries?.map((entryOrBlock, entryIdx) => {
                          if ((entryOrBlock as any).itemType === 'text-block') return null;
                          const entry = entryOrBlock as CreditEntry;
                          return (
                            <div
                              key={entry._id ?? entry.id ?? entryIdx}
                              style={{
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                padding: '10px 16px',
                                borderBottom: entryIdx < (role.entries?.length ?? 0) - 1 ? '1px solid var(--border-subtle)' : 'none',
                                gap: 12,
                              }}
                            >
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <InlineEdit
                                  value={entry.name}
                                  onSave={(name) => renameEntry(selectedDeptIdx, roleIdx, entryIdx, name)}
                                  style={{ fontSize: 14, color: 'var(--text-primary)' }}
                                />
                                {entry.characterName && (
                                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                                    as {entry.characterName}
                                  </p>
                                )}
                              </div>
                              <button
                                onClick={() => deleteEntry(selectedDeptIdx, roleIdx, entryIdx)}
                                style={{
                                  flexShrink: 0, background: 'none', border: 'none',
                                  cursor: 'pointer', color: 'var(--text-muted)',
                                  fontSize: 16, lineHeight: 1, padding: '2px 4px',
                                  borderRadius: 'var(--r-sm)',
                                  opacity: 0.5,
                                  transition: 'opacity 0.15s, color 0.15s',
                                }}
                                onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.color = 'var(--error)'; }}
                                onMouseLeave={(e) => { e.currentTarget.style.opacity = '0.5'; e.currentTarget.style.color = 'var(--text-muted)'; }}
                                title="Remove entry"
                              >
                                ×
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>Select a department to review</p>
          )}
        </div>
      </div>
    </div>
  );
}
