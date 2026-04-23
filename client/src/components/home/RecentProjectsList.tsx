'use client';

import React from 'react';
import Link from "next/link";
import { Badge } from '@/components/ui/badge';

interface RecentProjectsListProps {
    projects: any[];
    isLoading: boolean;
}

const RecentProjectsList = ({ projects, isLoading }: RecentProjectsListProps) => {
    return (
        <section style={{ marginBottom: 60 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
                <h2 style={{ fontSize: 20, color: 'var(--text-primary)', fontWeight: 600 }}>Recent Projects</h2>
                <Badge variant="outline">{projects.length} Total</Badge>
            </div>

            {isLoading ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
                    {[1, 2, 3].map(i => (
                        <div key={i} style={{ height: 200, background: 'var(--bg-card)', borderRadius: 'var(--r-lg)', border: '1px solid var(--border-subtle)', opacity: 0.5 }} className="animate-pulse" />
                    ))}
                </div>
            ) : projects.length > 0 ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
                    {projects.map((project) => (
                        <Link key={project._id} href={`/editor/${project._id}`} style={{ textDecoration: 'none' }}>
                            <div style={{
                                background: 'var(--bg-card)',
                                border: '1px solid var(--border-subtle)',
                                borderRadius: 'var(--r-lg)',
                                overflow: 'hidden',
                                cursor: 'pointer',
                                transition: 'all 220ms cubic-bezier(0.4, 0, 0.2, 1)',
                            }}
                                className="hover:border-gold hover:shadow-[var(--shadow-gold)] hover:-translate-y-1 group"
                            >
                                {/* Film strip thumbnail */}
                                <div style={{
                                    height: 120,
                                    background: 'linear-gradient(135deg, #000 0%, #111 100%)',
                                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                                    borderBottom: '1px solid var(--border-subtle)',
                                    position: 'relative',
                                    overflow: 'hidden',
                                }}>
                                    {/* Film strip perforations */}
                                    <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 20, background: '#1a1a1a', display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly', padding: '8px 4px' }}>
                                        {[0, 1, 2, 3, 4].map(i => <div key={i} style={{ width: 12, height: 8, borderRadius: 2, background: '#000' }} />)}
                                    </div>
                                    <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 20, background: '#1a1a1a', display: 'flex', flexDirection: 'column', justifyContent: 'space-evenly', padding: '8px 4px' }}>
                                        {[0, 1, 2, 3, 4].map(i => <div key={i} style={{ width: 12, height: 8, borderRadius: 2, background: '#000' }} />)}
                                    </div>

                                    {/* Credits preview */}
                                    <div style={{ textAlign: 'center', padding: '0 30px' }}>
                                        <p style={{ color: 'var(--gold-30)', fontSize: 12, fontWeight: 700, letterSpacing: '0.2em', textTransform: 'uppercase' }}>
                                            CineCredit
                                        </p>
                                        <p style={{ color: '#fff', fontSize: 14, fontWeight: 600, marginTop: 4, opacity: 0.9, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                            {project.projectName}
                                        </p>
                                    </div>
                                </div>

                                <div style={{ padding: '16px 20px' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                                        <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>{project.projectName}</p>
                                    </div>
                                    <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                                        <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{project.totalEntries} entries</p>
                                        <span style={{ width: 3, height: 3, borderRadius: '50%', background: 'var(--text-muted)' }} />
                                        <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{new Date(project.updatedAt).toLocaleDateString()}</p>
                                    </div>
                                    <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
                                        <span style={{ fontSize: 11, color: 'var(--gold-30)', opacity: 0, transition: 'opacity 220ms' }} className="group-hover:opacity-100">Open Editor →</span>
                                    </div>
                                </div>
                            </div>
                        </Link>
                    ))}
                </div>
            ) : (
                <div style={{
                    padding: '60px 0', textAlign: 'center',
                    background: 'var(--bg-elevated)', border: '1px dashed var(--border-subtle)',
                    borderRadius: 'var(--r-xl)', color: 'var(--text-muted)'
                }}>
                    <p style={{ fontSize: 14 }}>No projects yet. Upload a file to get started.</p>
                </div>
            )}
        </section>
    );
};

export { RecentProjectsList };
