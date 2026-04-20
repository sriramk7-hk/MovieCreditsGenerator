import Link from "next/link"


const RecentProjectsList = ({ data }: { data: any[] }) => {
    return (
        <section style={{ marginBottom: 80 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                <h2 style={{ fontSize: 20, color: 'var(--text-primary)' }}>
                    Recent Projects
                </h2>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
                {data.map((project) => (
                    <Link key={project.id} href={`/editor/${project.id}`} style={{ textDecoration: 'none' }}>
                        <div style={{
                            background: 'var(--bg-card)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: 'var(--r-lg)',
                            overflow: 'hidden',
                            cursor: 'pointer',
                            transition: 'all 220ms cubic-bezier(0.4, 0, 0.2, 1)',
                        }}
                            className="hover:border-[var(--border-gold)] hover:shadow-[var(--shadow-gold)] hover:-translate-y-0.5"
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
                                <div style={{ textAlign: 'center' }}>
                                    <p style={{ color: project.color, fontSize: 14, fontWeight: 700, letterSpacing: '0.1em' }}>
                                        CAST &amp; CREW
                                    </p>
                                    <p style={{ color: '#fff', fontSize: 11, marginTop: 4, opacity: 0.7 }}>
                                        {project.name}
                                    </p>
                                </div>
                            </div>
                            <div style={{ padding: '16px 20px' }}>
                                <p style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>{project.name}</p>
                                <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>{project.genre} · {project.entries} entries</p>
                            </div>
                        </div>
                    </Link>
                ))}
            </div>
        </section>
    )
}

export default RecentProjectsList;
