import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useCreditsStore } from '../../store/creditsStore';
import { useProjectStore } from '../../store/projectStore';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { isTextBlock, type Role } from '@shared/types/credit.types';

export function CreditFlowModal({ onClose }: { onClose: () => void }) {
  const { schema, moveItem, addDepartment, addRole, addEntry } = useCreditsStore();
  useProjectStore();
  const [mounted, setMounted] = useState(false);
  // Maps roleId -> pending image URL being typed before confirming
  const [pendingImageUrl, setPendingImageUrl] = useState<Record<string, string>>({});

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!schema || !mounted) return null;

  return createPortal(
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(10px)',
      display: 'flex', flexDirection: 'column', zIndex: 9999, padding: '40px 10%'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <h2 style={{ fontSize: 24, fontWeight: 700, color: 'var(--gold-20)', margin: 0 }}>Flow Editor</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 4 }}>Visually arrange your credit blocks. Support for side-by-side roles and image logos.</p>
        </div>
        <Button onClick={onClose} variant="ghost" size="icon">✕</Button>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', background: 'var(--bg-canvas)', borderRadius: 'var(--r-lg)', border: '1px solid var(--border-subtle)', padding: 32, display: 'flex', flexDirection: 'column', gap: 40 }}>
        {schema.departments.map((dept) => (
          <div
            key={dept._id || dept.id}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('text/plain', JSON.stringify({ id: dept._id || dept.id, type: 'dept' }));
              e.dataTransfer.effectAllowed = 'move';
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const data = JSON.parse(e.dataTransfer.getData('text/plain'));
              if (data.type === 'dept') {
                moveItem(data.id, dept._id || dept.id, 'dept');
              }
            }}
            style={{ border: '1px solid var(--border-dim)', borderRadius: 'var(--r-md)', padding: 24, position: 'relative', cursor: 'grab' }}
          >
            <div style={{ position: 'absolute', top: -14, left: 24, background: 'var(--bg-canvas)', padding: '0 12px', display: 'flex', gap: 12, alignItems: 'center' }}>
              <input
                value={dept.name}
                onChange={(e) => useCreditsStore.getState().updateDepartmentName(dept._id || dept.id, e.target.value)}
                placeholder="Department Name (e.g. CAST)"
                style={{ fontSize: 14, fontWeight: 700, color: 'var(--gold-30)', textTransform: 'uppercase', letterSpacing: '0.1em', background: 'transparent', border: 'none', outline: 'none', width: '100%' }}
              />
            </div>

            <div className="scroll-area" style={{ display: 'flex', flexWrap: 'wrap', gap: 24, marginTop: 12, maxHeight: dept.roles.length > 3 ? 400 : 'none', overflowY: 'auto', paddingRight: dept.roles.length > 3 ? 12 : 0 }}>
              {(dept.roles.filter(r => !isTextBlock(r)) as Role[]).map((role) => (
                <div
                  key={role._id || role.id}
                  draggable
                  onDragStart={(e) => {
                    e.stopPropagation();
                    e.dataTransfer.setData('text/plain', JSON.stringify({ id: role._id || role.id, type: 'role' }));
                    e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    e.dataTransfer.dropEffect = 'move';
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    const data = JSON.parse(e.dataTransfer.getData('text/plain'));
                    if (data.type === 'role') {
                      moveItem(data.id, role._id || role.id, 'role');
                    }
                  }}
                  style={{
                    flex: role.layoutType === 'inline' ? '1 1 0' : '1 1 100%',
                    background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-sm)', padding: 16, cursor: 'grab'
                  }}
                >
                  {(() => {
                    const roleId = role._id || role.id;
                    const hasImageEntry = role.entries.some(e => e.type === 'image');
                    const isPendingImg = pendingImageUrl[roleId] !== undefined;
                    return (
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, borderBottom: '1px solid var(--border-dim)', paddingBottom: 8 }}>
                        <div className='w-2/5'>
                          {hasImageEntry ? (
                            <span style={{ fontSize: 11, color: 'var(--text-muted)', fontStyle: 'italic' }}>Image block</span>
                          ) : (
                            <input
                              value={role.title}
                              onChange={(e) => useCreditsStore.getState().updateRoleTitle(roleId, e.target.value)}
                              placeholder="Role Title (e.g. Directed by)"
                              style={{ fontSize: 13, color: 'var(--text-primary)', fontStyle: 'italic', background: 'transparent', border: 'none', outline: 'none', width: '100%' }}
                            />
                          )}
                        </div>
                        <div className='flex flex-row justify-end items-end gap-2 w-3/5'>
                          {!hasImageEntry && (
                            <div>
                              <button onClick={() => addEntry(roleId, 'New Name')} style={{ padding: '6px', background: 'transparent', border: '1px dashed var(--border-subtle)', borderRadius: 'var(--r-xs)', color: 'var(--text-muted)', fontSize: 11, marginTop: 4, cursor: 'pointer' }}>
                                + Add Entry
                              </button>
                            </div>
                          )}
                          <div>
                            {isPendingImg ? (
                              <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                                <input
                                  autoFocus
                                  value={pendingImageUrl[roleId]}
                                  onChange={(e) => setPendingImageUrl(prev => ({ ...prev, [roleId]: e.target.value }))}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      const url = pendingImageUrl[roleId].trim();
                                      if (url) useCreditsStore.getState().addImageEntry(roleId, url);
                                      setPendingImageUrl(prev => { const n = { ...prev }; delete n[roleId]; return n; });
                                    } else if (e.key === 'Escape') {
                                      setPendingImageUrl(prev => { const n = { ...prev }; delete n[roleId]; return n; });
                                    }
                                  }}
                                  placeholder="Image URL, then Enter"
                                  style={{ fontSize: 11, background: 'var(--bg-canvas)', border: '1px solid var(--border-gold)', borderRadius: 'var(--r-xs)', padding: '4px 8px', color: 'var(--text-primary)', outline: 'none', width: 180 }}
                                />
                                <button
                                  onClick={() => {
                                    const url = pendingImageUrl[roleId].trim();
                                    if (url) useCreditsStore.getState().addImageEntry(roleId, url);
                                    setPendingImageUrl(prev => { const n = { ...prev }; delete n[roleId]; return n; });
                                  }}
                                  style={{ padding: '4px 8px', background: 'var(--gold-40)', border: 'none', borderRadius: 'var(--r-xs)', color: '#000', fontSize: 11, cursor: 'pointer' }}
                                >✓</button>
                                <button
                                  onClick={() => setPendingImageUrl(prev => { const n = { ...prev }; delete n[roleId]; return n; })}
                                  style={{ padding: '4px 8px', background: 'transparent', border: 'none', color: 'var(--error)', fontSize: 11, cursor: 'pointer' }}
                                >✕</button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setPendingImageUrl(prev => ({ ...prev, [roleId]: '' }))}
                                style={{ padding: '6px', background: 'transparent', border: '1px dashed var(--border-subtle)', borderRadius: 'var(--r-xs)', color: 'var(--gold-40)', fontSize: 11, cursor: 'pointer' }}
                              >
                                + Add Image
                              </button>
                            )}
                          </div>
                          <div>
                            <Badge variant={role.layoutType === 'inline' ? 'gold' : 'secondary'} className="text-[9px] cursor-pointer" onClick={() => {
                              useCreditsStore.getState().toggleRoleLayout(roleId);
                            }}>
                              {role.layoutType === 'inline' ? 'Inline' : 'Block'}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="scroll-area" style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: role.entries.length > 5 ? 200 : 'none', overflowY: 'auto', paddingRight: role.entries.length > 5 ? 8 : 0 }}>

                    {role.entries.map((entry) => (
                      <div
                        key={entry._id || entry.id}
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          e.dataTransfer.setData('text/plain', JSON.stringify({ id: entry._id || entry.id, type: 'entry' }));
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          e.dataTransfer.dropEffect = 'move';
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const data = JSON.parse(e.dataTransfer.getData('text/plain'));
                          if (data.type === 'entry') {
                            moveItem(data.id, entry._id || entry.id, 'entry');
                          }
                        }}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: 'rgba(255,255,255,0.02)', padding: '6px 12px', borderRadius: 'var(--r-xs)', cursor: 'grab' }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
                          {entry.type === 'image' ? (
                            <>
                              {entry.imageUrl ? (
                                <img
                                  src={entry.imageUrl}
                                  alt="preview"
                                  style={{ width: 40, height: 40, objectFit: 'contain', borderRadius: 4, border: '1px solid var(--border-subtle)', flexShrink: 0, background: 'rgba(255,255,255,0.05)' }}
                                  onError={(e) => { (e.target as HTMLImageElement).style.opacity = '0.2'; }}
                                />
                              ) : (
                                <div style={{ width: 40, height: 40, borderRadius: 4, border: '1px dashed var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>🖼️</div>
                              )}
                              <input
                                value={entry.name}
                                onChange={(e) => useCreditsStore.getState().updateEntryName(entry._id || entry.id, e.target.value)}
                                style={{ fontSize: 12, color: 'var(--gold-40)', background: 'transparent', border: 'none', outline: 'none', width: '120px' }}
                                placeholder="Image label"
                              />
                            </>
                          ) : (
                            <>
                              <span style={{ fontSize: 12 }}>📝</span>
                              <input
                                value={entry.name}
                                onChange={(e) => useCreditsStore.getState().updateEntryName(entry._id || entry.id, e.target.value)}
                                style={{ fontSize: 12, color: 'var(--text-primary)', background: 'transparent', border: 'none', outline: 'none', width: '120px' }}
                                placeholder="Actor Name"
                              />
                              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>...</span>
                              <input
                                value={entry.characterName || ''}
                                onChange={(e) => useCreditsStore.getState().updateEntryCharacterName(entry._id || entry.id, e.target.value)}
                                style={{ fontSize: 11, color: 'var(--text-secondary)', fontStyle: 'italic', background: 'transparent', border: 'none', outline: 'none', width: '120px' }}
                                placeholder="Character"
                              />
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

            </div>
            <div style={{ flex: '1 1 100%', display: 'flex', justifyContent: 'center', paddingTop: "20px" }}>
              <button onClick={() => addRole(dept._id || dept.id, 'New Role')} style={{ padding: '12px 24px', background: 'transparent', border: '1px dashed var(--border-gold)', borderRadius: 'var(--r-sm)', color: 'var(--gold-30)', fontSize: 12, cursor: 'pointer' }}>
                + Add Role to {dept.name}
              </button>
            </div>
          </div>
        ))}

        <div style={{ display: 'flex', justifyContent: 'center', marginTop: 20 }}>
          <button onClick={() => addDepartment('New Department')} style={{ padding: '16px 32px', background: 'var(--bg-elevated)', border: '1px solid var(--gold-40)', borderRadius: 'var(--r-md)', color: 'var(--gold-20)', fontSize: 14, fontWeight: 600, cursor: 'pointer', boxShadow: '0 0 20px rgba(201,168,76,0.1)' }}>
            + Add New Department
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
