import { useEffect, useMemo, useState } from 'react'

/**
 * ProjectPortalShell — client-facing chrome. Branded, minimal, no internal
 * navigation. Layout:
 *
 *   ┌───────────────────────────────────────────────────────────────┐
 *   │  [Logo]   My projects · My tasks · Documents · Updates        │  user menu
 *   ├───────────────────────────────────────────────────────────────┤
 *   │                                                               │
 *   │                     <page>                                    │
 *   │                                                               │
 *   ├───────────────────────────────────────────────────────────────┤
 *   │  © Tenant — Powered by Buildlish                              │
 *   └───────────────────────────────────────────────────────────────┘
 *
 * Registered with PersonaShellRegistry under shellCode "project-portal".
 */

type ShellProps = {
  user?: { id: string; displayName?: string; avatarUrl?: string; tenantName?: string; tenantLogoUrl?: string }
  initialRoute?: string
  apiBase?: string
}

const NAV = [
  { route: '/portal/projects',  label: 'Projects',  icon: 'folder' },
  { route: '/portal/tasks',     label: 'Tasks',     icon: 'check-square' },
  { route: '/portal/documents', label: 'Documents', icon: 'file-text' },
  { route: '/portal/updates',   label: 'Updates',   icon: 'megaphone' },
] as const

export function ProjectPortalShell(props: ShellProps) {
  const [route, setRoute] = useState<string>(props.initialRoute ?? '/portal/projects')
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || '/portal/projects')
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const navigate = (to: string) => {
    window.history.pushState({}, '', to)
    setRoute(to)
  }

  const Page = useMemo(() => {
    if (route.startsWith('/portal/projects/')) {
      const id = route.split('/').pop()
      setSelectedProjectId(id ?? null)
      return PortalProjectDetail
    }
    if (route.startsWith('/portal/tasks')) return PortalTasks
    if (route.startsWith('/portal/documents')) return PortalDocuments
    if (route.startsWith('/portal/updates')) return PortalUpdates
    return PortalProjects
  }, [route])

  const apiBase = props.apiBase ?? '/api/v1'

  return (
    <div className="portal-shell" data-testid="project-portal-shell"
         style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column',
                  background: 'var(--portal-bg, #fafafa)', color: 'var(--portal-fg, #0f172a)' }}>
      <PortalHeader
        nav={NAV} currentRoute={route} navigate={navigate}
        user={props.user}
        brandName={props.user?.tenantName}
        brandLogo={props.user?.tenantLogoUrl}
      />
      <main style={{ flex: 1, maxWidth: 1200, width: '100%', margin: '0 auto', padding: '24px' }}>
        <Page
          apiBase={apiBase}
          selectedProjectId={selectedProjectId}
          navigate={navigate}
        />
      </main>
      <PortalFooter brandName={props.user?.tenantName} />
    </div>
  )
}

// ── Header ───────────────────────────────────────────────────────────
function PortalHeader(p: {
  nav: typeof NAV
  currentRoute: string
  navigate: (to: string) => void
  user?: ShellProps['user']
  brandName?: string
  brandLogo?: string
}) {
  return (
    <header style={{ borderBottom: '1px solid var(--portal-border, #e2e8f0)', background: 'var(--portal-header-bg, #fff)',
                     padding: '12px 24px', display: 'flex', alignItems: 'center', gap: 24 }}>
      <button onClick={() => p.navigate('/portal/projects')}
              style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer',
                       display: 'flex', alignItems: 'center', gap: 8 }}>
        {p.brandLogo && <img src={p.brandLogo} alt="" style={{ height: 28 }} />}
        <strong style={{ fontSize: 16 }}>{p.brandName ?? 'Project portal'}</strong>
      </button>
      <nav style={{ display: 'flex', gap: 4, flex: 1 }}>
        {p.nav.map((item) => {
          const active = p.currentRoute === item.route
            || (item.route === '/portal/projects' && p.currentRoute.startsWith('/portal/projects/'))
          return (
            <button key={item.route} onClick={() => p.navigate(item.route)}
                    style={{ padding: '8px 14px', borderRadius: 6, border: 0, cursor: 'pointer',
                             background: active ? 'var(--portal-accent-bg, #ede9fe)' : 'transparent',
                             color: active ? 'var(--portal-accent-fg, #6d28d9)' : 'inherit',
                             fontWeight: active ? 600 : 400 }}>
              {item.label}
            </button>
          )
        })}
      </nav>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ fontSize: 14, color: '#64748b' }}>{p.user?.displayName}</span>
        <Avatar name={p.user?.displayName} url={p.user?.avatarUrl} />
      </div>
    </header>
  )
}

function PortalFooter({ brandName }: { brandName?: string }) {
  return (
    <footer style={{ borderTop: '1px solid #e2e8f0', padding: '16px 24px', textAlign: 'center',
                     fontSize: 12, color: '#64748b', background: '#fff' }}>
      © {new Date().getFullYear()} {brandName ?? 'Your tenant'} — Powered by Buildlish
    </footer>
  )
}

// ── Page: Projects list ─────────────────────────────────────────────
function PortalProjects(p: { apiBase: string; navigate: (to: string) => void }) {
  const [projects, setProjects] = useState<any[] | null>(null)
  const [search, setSearch] = useState('')

  useEffect(() => {
    fetch(`${p.apiBase}/portal/projects`, { credentials: 'include' })
      .then((r) => r.json()).then((b) => setProjects(b.data ?? []))
      .catch(() => setProjects([]))
  }, [p.apiBase])

  if (projects === null) return <Loader />
  const filtered = projects.filter((pr) => !search || pr.name?.toLowerCase().includes(search.toLowerCase()))

  return (
    <div>
      <PageTitle title="My projects" subtitle={`${projects.length} project${projects.length === 1 ? '' : 's'}`} />
      <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search projects…"
             style={{ width: '100%', padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: 6, marginBottom: 16 }} />
      {filtered.length === 0 ? <EmptyState text={search ? 'No matches' : 'You don\'t have any projects yet.'} /> : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
          {filtered.map((pr) => <ProjectCard key={pr.id} project={pr} onClick={() => p.navigate(`/portal/projects/${pr.id}`)} />)}
        </div>
      )}
    </div>
  )
}

// ── Page: Project detail ────────────────────────────────────────────
function PortalProjectDetail(p: { apiBase: string; selectedProjectId: string | null; navigate: (to: string) => void }) {
  const [data, setData] = useState<any | null>(null)
  const [tab, setTab] = useState<'overview' | 'tasks' | 'milestones' | 'documents' | 'updates' | 'feedback'>('overview')

  useEffect(() => {
    if (!p.selectedProjectId) return
    setData(null)
    fetch(`${p.apiBase}/portal/projects/${p.selectedProjectId}`, { credentials: 'include' })
      .then((r) => r.json()).then(setData)
      .catch(() => setData({ project: null }))
  }, [p.apiBase, p.selectedProjectId])

  if (!p.selectedProjectId) return <EmptyState text="Pick a project." />
  if (!data) return <Loader />
  if (!data.project) return <EmptyState text="Project not found or access denied." />

  const { project, milestones, tasks, updates, documents, permissions } = data
  const tabs: Array<[typeof tab, string, boolean]> = [
    ['overview',  'Overview',                   true],
    ['tasks',     'Tasks',                      permissions?.canSeeTasks],
    ['milestones','Milestones',                 permissions?.canSeeMilestones],
    ['documents', 'Documents',                  permissions?.canSeeDocuments],
    ['updates',   'Status updates',             true],
    ['feedback',  'Feedback',                   permissions?.canComment],
  ]

  return (
    <div>
      <button onClick={() => p.navigate('/portal/projects')}
              style={{ background: 'none', border: 0, padding: 0, cursor: 'pointer', color: '#7c3aed', marginBottom: 12 }}>
        ← Back to projects
      </button>
      <PageTitle title={project.name} subtitle={project.code} />
      <ProjectHeader project={project} />

      <nav style={{ display: 'flex', gap: 4, borderBottom: '1px solid #e2e8f0', marginTop: 24, marginBottom: 16 }}>
        {tabs.filter(([, , show]) => show).map(([id, label]) => (
          <button key={id} onClick={() => setTab(id as any)}
                  style={{ padding: '10px 14px', border: 0, background: 'transparent', cursor: 'pointer',
                           fontWeight: tab === id ? 600 : 400,
                           borderBottom: tab === id ? '2px solid #7c3aed' : '2px solid transparent',
                           color: tab === id ? '#7c3aed' : '#64748b' }}>
            {label}
          </button>
        ))}
      </nav>

      {tab === 'overview'   && <OverviewTab project={project} updates={updates} />}
      {tab === 'tasks'      && <TasksTab tasks={tasks} />}
      {tab === 'milestones' && <MilestonesTab milestones={milestones} />}
      {tab === 'documents'  && <DocumentsTab documents={documents} />}
      {tab === 'updates'    && <UpdatesTab updates={updates} />}
      {tab === 'feedback'   && <FeedbackTab projectId={project.id} apiBase={p.apiBase} />}
    </div>
  )
}

// ── Page: My tasks (across projects) ────────────────────────────────
function PortalTasks(p: { apiBase: string; navigate: (to: string) => void }) {
  const [projects, setProjects] = useState<any[] | null>(null)
  useEffect(() => {
    fetch(`${p.apiBase}/portal/projects`, { credentials: 'include' })
      .then((r) => r.json()).then((b) => setProjects(b.data ?? []))
      .catch(() => setProjects([]))
  }, [p.apiBase])

  if (projects === null) return <Loader />
  if (!projects.length) return <EmptyState text="No projects yet." />

  return (
    <div>
      <PageTitle title="My tasks" />
      {projects.map((pr) => (
        <button key={pr.id} onClick={() => p.navigate(`/portal/projects/${pr.id}`)}
                style={{ display: 'block', width: '100%', textAlign: 'left',
                         border: '1px solid #e2e8f0', borderRadius: 8, padding: 16, marginBottom: 12,
                         background: '#fff', cursor: 'pointer' }}>
          <strong>{pr.name}</strong>
          <div style={{ color: '#64748b', fontSize: 13, marginTop: 4 }}>
            Tap to open task list →
          </div>
        </button>
      ))}
    </div>
  )
}

function PortalDocuments(_p: { apiBase: string }) {
  return (
    <div>
      <PageTitle title="Documents" subtitle="Files shared with you across projects" />
      <EmptyState text="Open a project to see its documents." />
    </div>
  )
}

function PortalUpdates(_p: { apiBase: string }) {
  return (
    <div>
      <PageTitle title="Status updates" subtitle="Reports published by your project teams" />
      <EmptyState text="Open a project to see its status updates." />
    </div>
  )
}

// ── Tabs inside project detail ──────────────────────────────────────
function OverviewTab({ project, updates }: { project: any; updates: any[] }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
      <Card>
        <CardTitle>Health</CardTitle>
        <KeyValue k="State"      v={<StateBadge state={project.state} />} />
        <KeyValue k="Progress"   v={<Progress percent={Number(project.progressPercent ?? 0)} />} />
        <KeyValue k="Start"      v={fmtDate(project.startDate)} />
        <KeyValue k="End"        v={fmtDate(project.endDate)} />
        <KeyValue k="Priority"   v={project.priority ?? '—'} />
      </Card>
      <Card>
        <CardTitle>Latest update</CardTitle>
        {updates?.[0]
          ? <UpdateBlock u={updates[0]} />
          : <span style={{ color: '#94a3b8' }}>No published update yet.</span>}
      </Card>
    </div>
  )
}

function TasksTab({ tasks }: { tasks: any[] }) {
  if (!tasks?.length) return <EmptyState text="No tasks yet." />
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', background: '#fff', borderRadius: 8, overflow: 'hidden' }}>
      <thead>
        <tr style={{ background: '#f8fafc', textAlign: 'left' }}>
          <Th>Task</Th><Th>State</Th><Th>Priority</Th><Th>Due</Th><Th>Progress</Th>
        </tr>
      </thead>
      <tbody>
        {tasks.map((t) => (
          <tr key={t.id} style={{ borderTop: '1px solid #f1f5f9' }}>
            <Td><strong>{t.name}</strong>{t.description && <div style={{ color: '#64748b', fontSize: 12 }}>{t.description.slice(0, 100)}</div>}</Td>
            <Td><StateBadge state={t.state} /></Td>
            <Td>{t.priority}</Td>
            <Td>{fmtDate(t.dueDate)}</Td>
            <Td><Progress percent={Number(t.progressPercent ?? 0)} /></Td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function MilestonesTab({ milestones }: { milestones: any[] }) {
  if (!milestones?.length) return <EmptyState text="No milestones." />
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {milestones.map((m) => (
        <Card key={m.id}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <strong>{m.name}</strong>
            <StateBadge state={m.state} />
          </div>
          {m.description && <p style={{ color: '#64748b', marginTop: 6 }}>{m.description}</p>}
          <div style={{ color: '#64748b', fontSize: 13, marginTop: 6 }}>Due: {fmtDate(m.dueDate)}</div>
        </Card>
      ))}
    </div>
  )
}

function DocumentsTab({ documents }: { documents: any[] }) {
  if (!documents?.length) return <EmptyState text="No documents shared with you yet." />
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
      {documents.map((d) => (
        <a key={d.id} href={d.url} target="_blank" rel="noreferrer"
           style={{ display: 'block', border: '1px solid #e2e8f0', borderRadius: 8, padding: 14, background: '#fff',
                    color: 'inherit', textDecoration: 'none' }}>
          <div style={{ fontSize: 24, marginBottom: 6 }}>📄</div>
          <strong>{d.name}</strong>
          {d.version && <div style={{ color: '#64748b', fontSize: 12, marginTop: 4 }}>v{d.version}</div>}
        </a>
      ))}
    </div>
  )
}

function UpdatesTab({ updates }: { updates: any[] }) {
  if (!updates?.length) return <EmptyState text="No published status updates." />
  return <div style={{ display: 'grid', gap: 12 }}>{updates.map((u) => <UpdateBlock key={u.id} u={u} />)}</div>
}

function FeedbackTab({ projectId, apiBase }: { projectId: string; apiBase: string }) {
  const [body, setBody] = useState('')
  const [sent, setSent] = useState(false)
  const submit = async () => {
    if (!body.trim()) return
    await fetch(`${apiBase}/portal/feedback`, {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ projectId, kind: 'comment', body }),
    })
    setSent(true)
    setBody('')
  }
  return (
    <Card>
      <CardTitle>Send feedback to the team</CardTitle>
      <textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Type your comment, request, or question…"
                style={{ width: '100%', minHeight: 120, padding: 12, border: '1px solid #e2e8f0', borderRadius: 6, resize: 'vertical' }} />
      <button onClick={submit} disabled={!body.trim()}
              style={{ marginTop: 10, padding: '10px 18px', background: '#7c3aed', color: '#fff',
                       border: 0, borderRadius: 6, cursor: body.trim() ? 'pointer' : 'not-allowed', opacity: body.trim() ? 1 : 0.5 }}>
        Send
      </button>
      {sent && <div style={{ color: '#16a34a', marginTop: 8 }}>Thanks — the team will see it shortly.</div>}
    </Card>
  )
}

// ── Reusable bits ───────────────────────────────────────────────────
function ProjectCard({ project, onClick }: { project: any; onClick: () => void }) {
  return (
    <button onClick={onClick}
            style={{ textAlign: 'left', background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: 18,
                     cursor: 'pointer', transition: 'box-shadow 120ms', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <strong>{project.name}</strong>
        <StateBadge state={project.state} />
      </div>
      <Progress percent={Number(project.progressPercent ?? 0)} />
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#64748b' }}>
        <span>{project.code}</span>
        <span>{fmtDate(project.endDate)}</span>
      </div>
    </button>
  )
}

function ProjectHeader({ project }: { project: any }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginTop: 12,
                  background: '#fff', borderRadius: 8, padding: 16, border: '1px solid #e2e8f0' }}>
      <Stat label="State" value={<StateBadge state={project.state} />} />
      <Stat label="Progress" value={`${Math.round(Number(project.progressPercent ?? 0))}%`} />
      <Stat label="Start" value={fmtDate(project.startDate)} />
      <Stat label="End" value={fmtDate(project.endDate)} />
    </div>
  )
}

function UpdateBlock({ u }: { u: any }) {
  return (
    <Card>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <strong>{u.name}</strong>
        <StatusPill status={u.status} />
      </div>
      <div style={{ color: '#64748b', fontSize: 12, marginBottom: 8 }}>{fmtDate(u.updateDate)}</div>
      {u.summary && <p style={{ marginTop: 0 }}>{u.summary}</p>}
      {u.highlights && <Section title="Highlights" text={u.highlights} />}
      {u.blockers   && <Section title="Blockers"   text={u.blockers} />}
      {u.nextSteps  && <Section title="Next steps" text={u.nextSteps} />}
      {u.askOfClient && <Section title="What we need from you" text={u.askOfClient} highlight />}
    </Card>
  )
}

const Section = (p: { title: string; text: string; highlight?: boolean }) => (
  <div style={{ marginTop: 8 }}>
    <strong style={{ fontSize: 13, color: p.highlight ? '#7c3aed' : '#0f172a' }}>{p.title}</strong>
    <p style={{ marginTop: 4, whiteSpace: 'pre-wrap' }}>{p.text}</p>
  </div>
)

const Card = (p: { children: React.ReactNode }) =>
  <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 10, padding: 16 }}>{p.children}</div>
const CardTitle = (p: { children: React.ReactNode }) =>
  <h3 style={{ fontSize: 14, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5, margin: '0 0 12px 0' }}>{p.children}</h3>
const Th = (p: { children: React.ReactNode }) =>
  <th style={{ padding: '10px 14px', fontSize: 12, color: '#64748b', textTransform: 'uppercase', letterSpacing: 0.5 }}>{p.children}</th>
const Td = (p: { children: React.ReactNode }) =>
  <td style={{ padding: '12px 14px', verticalAlign: 'top' }}>{p.children}</td>
const PageTitle = (p: { title: string; subtitle?: string }) =>
  <div style={{ marginBottom: 16 }}>
    <h1 style={{ margin: 0, fontSize: 24 }}>{p.title}</h1>
    {p.subtitle && <div style={{ color: '#64748b', fontSize: 14, marginTop: 4 }}>{p.subtitle}</div>}
  </div>
const KeyValue = (p: { k: string; v: any }) =>
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0' }}>
    <span style={{ color: '#64748b', fontSize: 13 }}>{p.k}</span>
    <span>{p.v}</span>
  </div>
const Stat = (p: { label: string; value: any }) =>
  <div>
    <div style={{ fontSize: 11, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 0.5 }}>{p.label}</div>
    <div style={{ fontSize: 16, marginTop: 4 }}>{p.value}</div>
  </div>
const Loader   = () => <div style={{ textAlign: 'center', padding: 40, color: '#94a3b8' }}>Loading…</div>
const EmptyState = (p: { text: string }) => <div style={{ textAlign: 'center', padding: 60, color: '#94a3b8' }}>{p.text}</div>
const fmtDate = (d: any) => d ? new Date(d).toLocaleDateString() : '—'

function Progress({ percent }: { percent: number }) {
  const pct = Math.max(0, Math.min(100, percent))
  const color = pct >= 80 ? '#16a34a' : pct >= 40 ? '#f59e0b' : '#ef4444'
  return (
    <div style={{ width: '100%', height: 8, background: '#f1f5f9', borderRadius: 4, overflow: 'hidden' }}>
      <div style={{ width: `${pct}%`, height: '100%', background: color, transition: 'width 240ms' }} />
    </div>
  )
}

function StateBadge({ state }: { state?: string }) {
  if (!state) return null
  const palette: Record<string, [string, string]> = {
    draft:       ['#f1f5f9', '#64748b'],
    in_progress: ['#dbeafe', '#1e40af'],
    on_hold:     ['#fef3c7', '#92400e'],
    completed:   ['#dcfce7', '#15803d'],
    cancelled:   ['#fee2e2', '#991b1b'],
    backlog:     ['#f1f5f9', '#64748b'],
    todo:        ['#e0e7ff', '#3730a3'],
    in_review:   ['#fde68a', '#92400e'],
    blocked:     ['#fee2e2', '#991b1b'],
    done:        ['#dcfce7', '#15803d'],
    pending:     ['#fef3c7', '#92400e'],
  }
  const [bg, fg] = palette[state] ?? ['#f1f5f9', '#64748b']
  return <span style={{ background: bg, color: fg, padding: '3px 10px', borderRadius: 999, fontSize: 12 }}>{state.replace(/_/g, ' ')}</span>
}

function StatusPill({ status }: { status?: string }) {
  const palette: Record<string, [string, string, string]> = {
    on_track:  ['#dcfce7', '#15803d', '● On track'],
    at_risk:   ['#fef3c7', '#92400e', '◐ At risk'],
    off_track: ['#fee2e2', '#991b1b', '○ Off track'],
    on_hold:   ['#e0e7ff', '#3730a3', '⏸ On hold'],
    completed: ['#dcfce7', '#15803d', '✓ Completed'],
    to_define: ['#f1f5f9', '#64748b', '? To define'],
  }
  const [bg, fg, label] = palette[status ?? 'to_define'] ?? ['#f1f5f9', '#64748b', status ?? '—']
  return <span style={{ background: bg, color: fg, padding: '3px 10px', borderRadius: 999, fontSize: 12 }}>{label}</span>
}

function Avatar({ name, url }: { name?: string; url?: string }) {
  if (url) return <img src={url} alt="" style={{ width: 32, height: 32, borderRadius: 999 }} />
  const initials = (name ?? '?').split(' ').map((s) => s[0]).slice(0, 2).join('').toUpperCase()
  return (
    <div style={{ width: 32, height: 32, borderRadius: 999, background: '#7c3aed', color: '#fff',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 600 }}>
      {initials}
    </div>
  )
}

export default ProjectPortalShell
