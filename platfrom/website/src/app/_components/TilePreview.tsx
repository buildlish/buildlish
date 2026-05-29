/**
 * TilePreview — tiny illustrative mockups rendered inside each bento
 * tile so visitors see WHAT each app type looks like, not just read
 * a description. Pure CSS/SVG so they recolour automatically with the
 * tile's Aurora hue.
 *
 * `compact` cuts the preview down for the small (1×1) tiles so the
 * title + body don't get pushed off-screen.
 */

import { AURORA } from '@/lib/brand'

export type PreviewKind = 'approvals' | 'crm' | 'portal' | 'dashboard' | 'invoice' | 'workflow' | 'chat'

interface TilePreviewProps {
  kind: PreviewKind
  accent: string
  compact?: boolean
}

export function TilePreview({ kind, accent, compact = false }: TilePreviewProps) {
  switch (kind) {
    case 'approvals': return <ApprovalsPreview accent={accent} compact={compact} />
    case 'crm':       return <CrmPreview accent={accent} compact={compact} />
    case 'portal':    return <PortalPreview accent={accent} compact={compact} />
    case 'dashboard': return <DashboardPreview accent={accent} compact={compact} />
    case 'invoice':   return <InvoicePreview accent={accent} compact={compact} />
    case 'workflow':  return <WorkflowPreview accent={accent} compact={compact} />
    case 'chat':      return <ChatPreview accent={accent} compact={compact} />
  }
}

// ── Chat / AI integration ─────────────────────────────────────────
function ChatPreview({ accent, compact }: { accent: string; compact: boolean }) {
  if (compact) {
    // Std tile (1×1) — two tight messages, no header
    return (
      <div className="w-full rounded-lg bg-background/85 backdrop-blur-sm border border-foreground/[0.08] p-2 shadow-sm space-y-1.5">
        <UserBubble compact>Revenue last month?</UserBubble>
        <AIBubble accent={accent} compact>
          <span className="font-semibold" style={{ color: accent }}>$48.2k</span> · up 18%
        </AIBubble>
        <UserBubble compact>Email overdue customers</UserBubble>
        <AIBubble accent={accent} compact>
          <span className="inline-flex items-center gap-1 font-medium" style={{ color: AURORA.mint }}>
            ✓ Sent 3
          </span>
        </AIBubble>
      </div>
    )
  }
  return (
    <div className="w-full rounded-xl bg-background/85 backdrop-blur-sm border border-foreground/[0.08] overflow-hidden shadow-sm flex flex-col h-full max-h-[260px]">
      <div className="flex items-center justify-between px-3 h-7 border-b border-foreground/[0.06] bg-foreground/[0.015]">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ background: accent }} />
          <span className="text-[10px] font-medium text-foreground/65">Ask your business</span>
        </div>
        <span className="text-[8px] font-mono text-foreground/40">via Claude, GPT, Gemini…</span>
      </div>
      <div className="flex-1 p-2.5 space-y-1.5 overflow-hidden">
        <UserBubble>How much revenue last month, and who owes us money?</UserBubble>
        <AIBubble accent={accent}>
          <p>$48.2k — up 18% from May. <span className="font-medium" style={{ color: accent }}>3 overdue invoices</span>:</p>
          <div className="mt-1 space-y-0.5">
            <div className="flex justify-between gap-2 text-[9px]">
              <span>Wayne Industries</span>
              <span className="font-mono text-foreground/65">$4,500 · 12d late</span>
            </div>
            <div className="flex justify-between gap-2 text-[9px]">
              <span>Stark LLC</span>
              <span className="font-mono text-foreground/65">$890 · 5d late</span>
            </div>
          </div>
        </AIBubble>
        <UserBubble>Send them a polite reminder.</UserBubble>
        <AIBubble accent={accent}>
          <p>
            <span className="inline-flex items-center gap-1 font-medium" style={{ color: AURORA.mint }}>
              <span>✓</span> Done.
            </span>
            {' '}2 emails sent, marked "follow-up" in CRM.
          </p>
        </AIBubble>
      </div>
    </div>
  )
}

function UserBubble({ children, compact = false }: { children: React.ReactNode; compact?: boolean }) {
  return (
    <div className="flex justify-end">
      <div className={`max-w-[85%] rounded-md bg-foreground/[0.06] text-foreground/85 ${compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-1 text-[10px]'}`}>
        {children}
      </div>
    </div>
  )
}

function AIBubble({ children, accent, compact = false }: { children: React.ReactNode; accent: string; compact?: boolean }) {
  return (
    <div className="flex gap-1">
      <span
        className={`rounded flex-shrink-0 flex items-center justify-center text-white font-bold ${compact ? 'h-3 w-3 text-[7px] mt-0.5' : 'h-4 w-4 text-[8px] mt-0.5'}`}
        style={{ background: `linear-gradient(135deg, ${accent}, ${AURORA.iris})` }}
      >
        B
      </span>
      <div className={`max-w-[88%] rounded-md bg-background border border-foreground/[0.08] text-foreground/80 leading-snug ${compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-1 text-[10px]'}`}>
        {children}
      </div>
    </div>
  )
}

// ── Approvals list ─────────────────────────────────────────────────
function ApprovalsPreview({ accent, compact }: { accent: string; compact: boolean }) {
  const allRows = [
    { label: 'Approve PO #4452',          state: 'pending',  hue: accent },
    { label: 'Vendor onboarding · Maya',  state: 'done',     hue: AURORA.mint },
    { label: 'Expense reimburse · Q3',    state: 'done',     hue: AURORA.mint },
    { label: 'Reset password · sara@…',   state: 'pending',  hue: AURORA.marigold },
  ]
  const rows = compact ? allRows.slice(0, 2) : allRows
  return (
    <div className="w-full rounded-lg bg-background/85 backdrop-blur-sm border border-foreground/[0.08] overflow-hidden shadow-sm">
      <div className="flex items-center justify-between px-2.5 h-6 border-b border-foreground/[0.06] bg-foreground/[0.015]">
        <span className="text-[9px] font-medium text-foreground/55">Approvals</span>
        <span className="text-[8px] font-mono text-foreground/40">{allRows.length}</span>
      </div>
      {rows.map((row, i) => (
        <div key={i} className="flex items-center gap-2 px-2.5 h-6 border-b border-foreground/[0.04] last:border-b-0">
          <span
            className="h-2.5 w-2.5 rounded-sm border-[1.5px] flex-shrink-0 flex items-center justify-center"
            style={{
              borderColor: row.state === 'done' ? row.hue : 'rgba(0,0,0,0.18)',
              background: row.state === 'done' ? row.hue : 'transparent',
            }}
          >
            {row.state === 'done' && <span className="text-white text-[7px] leading-none">✓</span>}
          </span>
          <span className={`text-[10px] truncate ${row.state === 'done' ? 'text-foreground/40 line-through' : 'text-foreground/75'}`}>
            {row.label}
          </span>
        </div>
      ))}
    </div>
  )
}

// ── CRM kanban ─────────────────────────────────────────────────────
function CrmPreview({ accent, compact }: { accent: string; compact: boolean }) {
  // Tall tile gets more deals stacked per column.
  const cols = compact
    ? [
        { name: 'Lead',  deals: [{ co: 'Acme',  amt: '$32k', hue: accent }] },
        { name: 'Won',   deals: [{ co: 'Stark', amt: '$58k', hue: AURORA.mint }] },
      ]
    : [
        { name: 'Lead',  deals: [{ co: 'Acme', amt: '$32k', hue: accent }, { co: 'Globex', amt: '$24k', hue: accent }] },
        { name: 'Negot', deals: [{ co: 'Wayne', amt: '$120k', hue: AURORA.iris }, { co: 'Initech', amt: '$45k', hue: AURORA.iris }] },
        { name: 'Won',   deals: [{ co: 'Stark', amt: '$58k', hue: AURORA.mint }, { co: 'Hooli', amt: '$92k', hue: AURORA.mint }] },
      ]
  return (
    <div className={`w-full rounded-lg bg-background/85 backdrop-blur-sm border border-foreground/[0.08] p-1.5 shadow-sm grid gap-1`}
         style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` }}>
      {cols.map((col) => (
        <div key={col.name} className="bg-foreground/[0.02] rounded p-1">
          <p className="text-[8px] uppercase tracking-wider text-foreground/45 mb-1 font-medium px-0.5">{col.name}</p>
          <div className="space-y-1">
            {col.deals.map((d, i) => (
              <div key={i} className="bg-background border border-foreground/[0.08] rounded px-1.5 py-1">
                <div className="flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ background: d.hue }} />
                  <span className="text-[9px] font-medium truncate">{d.co}</span>
                </div>
                <p className="text-[8px] font-mono text-foreground/55 leading-none mt-0.5">{d.amt}</p>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// ── Customer portal ────────────────────────────────────────────────
function PortalPreview({ accent, compact }: { accent: string; compact: boolean }) {
  if (compact) {
    // Tighter for std tiles: 3 stat tiles, no profile header
    return (
      <div className="w-full rounded-lg bg-background/85 backdrop-blur-sm border border-foreground/[0.08] p-2 shadow-sm grid grid-cols-3 gap-1">
        {[
          { label: 'Tickets',  value: '3',  hue: accent },
          { label: 'Invoices', value: '12', hue: AURORA.marigold },
          { label: 'Files',    value: '8',  hue: AURORA.iris },
        ].map((item) => (
          <div key={item.label} className="bg-foreground/[0.025] rounded p-1.5 text-center">
            <p className="text-[7px] text-foreground/45 uppercase tracking-wider mb-0.5 font-medium">{item.label}</p>
            <p className="text-[15px] font-bold leading-none" style={{ color: item.hue }}>{item.value}</p>
          </div>
        ))}
      </div>
    )
  }
  return (
    <div className="w-full rounded-lg bg-background/85 backdrop-blur-sm border border-foreground/[0.08] p-2.5 shadow-sm">
      <div className="flex items-center gap-2 mb-2 pb-2 border-b border-foreground/[0.05]">
        <span className="h-7 w-7 rounded-full" style={{ background: `linear-gradient(135deg, ${accent}, ${AURORA.iris})` }} />
        <div>
          <p className="text-[11px] font-medium leading-tight">Hi, Sara</p>
          <p className="text-[9px] text-foreground/45 leading-tight">acme.com</p>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1">
        {[
          { label: 'Tickets',  value: '3',  hue: accent },
          { label: 'Invoices', value: '12', hue: AURORA.marigold },
          { label: 'Files',    value: '8',  hue: AURORA.iris },
        ].map((item) => (
          <div key={item.label} className="bg-foreground/[0.025] rounded p-1.5">
            <p className="text-[8px] text-foreground/45 uppercase tracking-wider mb-0.5 font-medium">{item.label}</p>
            <p className="text-base font-bold leading-none" style={{ color: item.hue }}>{item.value}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

// ── Dashboard ──────────────────────────────────────────────────────
function DashboardPreview({ accent, compact }: { accent: string; compact: boolean }) {
  const bars = [40, 65, 50, 80, 70, 95]
  const max = Math.max(...bars)
  const barHeight = compact ? 'h-8' : 'h-10'
  return (
    <div className="w-full rounded-lg bg-background/85 backdrop-blur-sm border border-foreground/[0.08] p-2 shadow-sm">
      <div className="flex items-baseline justify-between mb-1.5">
        <div>
          <p className="text-[7px] uppercase tracking-wider text-foreground/45 font-medium">Revenue</p>
          <p className="text-[13px] font-bold leading-none" style={{ color: accent }}>$48.2k</p>
        </div>
        <span className="text-[8px] font-mono text-foreground/55">+18%</span>
      </div>
      <div className={`flex items-end gap-0.5 ${barHeight}`}>
        {bars.map((h, i) => (
          <div
            key={i}
            className="flex-1 rounded-sm"
            style={{
              height: `${(h / max) * 100}%`,
              background: i === bars.length - 1 ? accent : `${accent}55`,
            }}
          />
        ))}
      </div>
    </div>
  )
}

// ── Invoice table ──────────────────────────────────────────────────
function InvoicePreview({ accent, compact }: { accent: string; compact: boolean }) {
  const rows = [
    { num: 'INV-201', co: 'Acme',    amt: '$1,200', status: 'Paid',     hue: AURORA.mint },
    { num: 'INV-202', co: 'Wayne',   amt: '$4,500', status: 'Pending',  hue: AURORA.marigold },
    { num: 'INV-203', co: 'Stark',   amt: '$890',   status: 'Overdue',  hue: accent },
  ]
  // Grid: # | Customer | Amount | Status
  return (
    <div className="w-full rounded-lg bg-background/85 backdrop-blur-sm border border-foreground/[0.08] overflow-hidden shadow-sm">
      <div className="grid grid-cols-[52px_1fr_60px_56px] gap-1.5 px-2.5 h-5 items-center border-b border-foreground/[0.06] bg-foreground/[0.015]">
        <span className="text-[8px] uppercase tracking-wider text-foreground/45 font-medium">#</span>
        <span className="text-[8px] uppercase tracking-wider text-foreground/45 font-medium">Customer</span>
        <span className="text-[8px] uppercase tracking-wider text-foreground/45 font-medium text-right">Amount</span>
        <span className="text-[8px] uppercase tracking-wider text-foreground/45 font-medium text-right">Status</span>
      </div>
      {rows.map((r) => (
        <div key={r.num} className="grid grid-cols-[52px_1fr_60px_56px] gap-1.5 px-2.5 h-6 items-center border-b border-foreground/[0.04] last:border-b-0">
          <span className="text-[9px] font-mono text-foreground/55">{r.num}</span>
          <span className="text-[10px] text-foreground/80">{r.co}</span>
          <span className="text-[9px] font-mono text-foreground/70 text-right">{r.amt}</span>
          <span
            className="text-[8px] px-1.5 py-0.5 rounded font-medium text-center"
            style={{ background: `${r.hue}22`, color: r.hue }}
          >
            {r.status}
          </span>
        </div>
      ))}
    </div>
  )
}

// ── Workflow nodes ─────────────────────────────────────────────────
function WorkflowPreview({ accent, compact }: { accent: string; compact: boolean }) {
  // Always render a vertical-friendly version that doesn't overflow
  // the narrow std tile horizontally.
  return (
    <div className="w-full rounded-lg bg-background/85 backdrop-blur-sm border border-foreground/[0.08] p-2.5 shadow-sm space-y-1.5">
      <div className="flex items-center gap-1">
        <Node label="Submit" hue={accent} />
        <Arrow />
        <Node label="Review" hue={AURORA.marigold} />
      </div>
      <div className="flex items-center gap-1">
        <Arrow vertical />
        <Node label="Approve" hue={AURORA.mint} />
        {!compact && (
          <>
            <Arrow />
            <Node label="Notify" hue={AURORA.iris} />
          </>
        )}
      </div>
    </div>
  )
}

function Node({ label, hue }: { label: string; hue: string }) {
  return (
    <div
      className="rounded border bg-background flex items-center justify-center font-medium px-1.5 h-5 text-[9px] whitespace-nowrap"
      style={{ borderColor: `${hue}55`, color: hue }}
    >
      <span className="h-1 w-1 rounded-full mr-1" style={{ background: hue }} />
      {label}
    </div>
  )
}

function Arrow({ vertical = false }: { vertical?: boolean }) {
  return <span className="text-foreground/30 text-[10px] leading-none shrink-0">{vertical ? '↳' : '→'}</span>
}
