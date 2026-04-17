import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Calendar as CalendarIcon, GripVertical } from 'lucide-react'
import {
  differenceInCalendarDays, addDays, format, startOfDay, eachDayOfInterval,
  eachWeekOfInterval, eachMonthOfInterval, isToday,
} from 'date-fns'
import { useTranslation } from '@/lib/i18n'
import type { SearchParams } from '@/lib/searchApi'
import { useModelSearch } from '@/hooks/useModelQuery'
import { useUpdateRecord } from '@/hooks/useModelMutations'

interface GanttViewProps {
  definition: any
  token: string
  onNavigate?: (target: 'list' | 'form', recordId?: string) => void
  searchParams?: SearchParams
}

type ZoomLevel = 'day' | 'week' | 'month'

interface GanttRecord {
  id: string; title: string; startDate: Date; endDate: Date
  progress?: number; colorIndex: number; raw: Record<string, any>
}

const PALETTE = [
  'hsl(221,83%,53%)', 'hsl(142,76%,36%)', 'hsl(38,92%,50%)', 'hsl(280,65%,55%)',
  'hsl(350,65%,55%)', 'hsl(190,75%,45%)', 'hsl(25,85%,55%)', 'hsl(160,60%,40%)',
]
const PALETTE_DARK = [
  'hsl(221,83%,40%)', 'hsl(142,76%,26%)', 'hsl(38,92%,38%)', 'hsl(280,65%,42%)',
  'hsl(350,65%,42%)', 'hsl(190,75%,33%)', 'hsl(25,85%,42%)', 'hsl(160,60%,30%)',
]
const LEFT_W = 250, ROW_H = 36, BAR_H = 28, BAR_PAD = (ROW_H - BAR_H) / 2
const MIN_BAR_W = 4, PAD_DAYS = 7
const COL_W: Record<ZoomLevel, number> = { day: 40, week: 100, month: 150 }

function parseDate(v: any): Date | null {
  if (!v) return null
  const d = new Date(v)
  return isNaN(d.getTime()) ? null : startOfDay(d)
}

function autoDetectDate(fields: Record<string, any>): string | undefined {
  for (const [n, d] of Object.entries(fields || {}))
    if (d.type === 'date' || d.type === 'datetime') return n
  return undefined
}

function getUnits(start: Date, end: Date, z: ZoomLevel) {
  if (z === 'day') return eachDayOfInterval({ start, end })
  if (z === 'week') return eachWeekOfInterval({ start, end }, { weekStartsOn: 1 })
  return eachMonthOfInterval({ start, end })
}

function fmtUnit(d: Date, z: ZoomLevel): string {
  if (z === 'day') return format(d, 'MMM d')
  if (z === 'week') return `${format(d, 'MMM d')}-${format(addDays(d, 6), 'd')}`
  return format(d, 'MMMM yyyy')
}

function dateToPx(date: Date, origin: Date, z: ZoomLevel, cw: number): number {
  const days = differenceInCalendarDays(date, origin)
  if (z === 'day') return days * cw
  if (z === 'week') return (days / 7) * cw
  return (days / 30.44) * cw
}

function pxToDays(px: number, z: ZoomLevel, cw: number): number {
  if (z === 'day') return Math.round(px / cw)
  if (z === 'week') return Math.round((px / cw) * 7)
  return Math.round((px / cw) * 30.44)
}

export const GanttView: React.FC<GanttViewProps> = ({ definition, token, onNavigate, searchParams }) => {
  const { t } = useTranslation()
  const [zoom, setZoom] = useState<ZoomLevel>('week')
  const leftRef = useRef<HTMLDivElement>(null)
  const rightRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const syncRef = useRef(false)
  const [drag, setDrag] = useState<{ idx: number; mode: 'move' | 'resize'; sx: number; oL: number; oW: number } | null>(null)
  const [dragDx, setDragDx] = useState(0)

  const fields = definition.fields || {}
  const dateStartF = definition.dateStart || autoDetectDate(fields) || 'date_start'
  const dateEndF = definition.dateEnd || 'date_end'
  const titleF = definition.titleField || 'name'
  const progressF = definition.progressField
  const colorF = definition.colorField
  const editable = definition.edit !== false

  // ── React-query data fetching ──────────────────────────────────────────
  const { data: queryResult, isLoading: loading } = useModelSearch({
    model: definition.model,
    token,
    searchParams,
    limit: 500,
  })

  // ── Mutation for drag updates ──────────────────────────────────────────
  const updateMutation = useUpdateRecord({ model: definition.model, token })

  // ── Transform raw data to GanttRecords ──────────────────────────────────
  const records = useMemo(() => {
    const rawData: any[] = queryResult?.data || []
    const colorVals: string[] = []
    if (colorF) rawData.forEach((r: any) => {
      const v = String(r[colorF] ?? '')
      if (v && !colorVals.includes(v)) colorVals.push(v)
    })

    const mapped: GanttRecord[] = []
    for (const row of rawData) {
      const s = parseDate(row[dateStartF])
      const e = parseDate(row[dateEndF]) ?? s
      if (!s || !e) continue
      const ci = colorF
        ? Math.max(0, colorVals.indexOf(String(row[colorF] ?? ''))) % PALETTE.length
        : mapped.length % PALETTE.length
      mapped.push({
        id: row.id, title: row[titleF] || row.name || `#${row.id}`,
        startDate: s, endDate: e < s ? s : e,
        progress: progressF ? Number(row[progressF]) || 0 : undefined,
        colorIndex: ci, raw: row,
      })
    }
    return mapped
  }, [queryResult, dateStartF, dateEndF, titleF, progressF, colorF])

  // Local records state for optimistic drag updates
  const [localRecords, setLocalRecords] = useState<GanttRecord[]>([])
  useEffect(() => { setLocalRecords(records) }, [records])

  const displayRecords = localRecords

  // ── Date range ─────────────────────────────────────────────────────────────
  const { rangeStart, units, totalW } = useMemo(() => {
    const today = startOfDay(new Date())
    if (!displayRecords.length) {
      const s = addDays(today, -PAD_DAYS), e = addDays(today, PAD_DAYS)
      const u = getUnits(s, e, zoom)
      return { rangeStart: s, units: u, totalW: u.length * COL_W[zoom] }
    }
    let earliest = displayRecords[0]!.startDate, latest = displayRecords[0]!.endDate
    for (const r of displayRecords) {
      if (r.startDate < earliest) earliest = r.startDate
      if (r.endDate > latest) latest = r.endDate
    }
    const s = addDays(earliest, -PAD_DAYS), e = addDays(latest, PAD_DAYS)
    const u = getUnits(s, e, zoom)
    return { rangeStart: s, units: u, totalW: u.length * COL_W[zoom] }
  }, [displayRecords, zoom])

  const cw = COL_W[zoom]

  // ── Scroll sync ────────────────────────────────────────────────────────────
  const syncScroll = useCallback((src: 'left' | 'right') => {
    if (syncRef.current) return
    syncRef.current = true
    const from = src === 'left' ? leftRef.current : rightRef.current
    const to = src === 'left' ? rightRef.current : leftRef.current
    if (from && to) to.scrollTop = from.scrollTop
    requestAnimationFrame(() => { syncRef.current = false })
  }, [])

  const scrollToToday = useCallback(() => {
    const el = rightRef.current
    if (!el) return
    el.scrollLeft = Math.max(0, dateToPx(startOfDay(new Date()), rangeStart, zoom, cw) - el.clientWidth / 2)
  }, [rangeStart, zoom, cw])

  useEffect(() => {
    if (!loading && displayRecords.length) setTimeout(scrollToToday, 50)
  }, [loading, displayRecords.length, scrollToToday])

  // ── Drag ───────────────────────────────────────────────────────────────────
  const onBarDown = useCallback((e: React.MouseEvent, idx: number, mode: 'move' | 'resize') => {
    if (!editable) return
    e.stopPropagation(); e.preventDefault()
    const rec = displayRecords[idx]!
    const l = dateToPx(rec.startDate, rangeStart, zoom, cw)
    const w = Math.max(MIN_BAR_W, dateToPx(rec.endDate, rangeStart, zoom, cw) - l)
    setDrag({ idx, mode, sx: e.clientX, oL: l, oW: w }); setDragDx(0)
  }, [editable, displayRecords, rangeStart, zoom, cw])

  useEffect(() => {
    if (!drag) return
    const onMove = (e: MouseEvent) => setDragDx(e.clientX - drag.sx)
    const onUp = async (e: MouseEvent) => {
      const dd = pxToDays(e.clientX - drag.sx, zoom, cw)
      const rec = displayRecords[drag.idx]
      setDrag(null); setDragDx(0)
      if (!dd || !rec) return

      let ns = rec.startDate, ne = rec.endDate
      if (drag.mode === 'move') { ns = addDays(ns, dd); ne = addDays(ne, dd) }
      else { ne = addDays(ne, dd); if (ne < ns) ne = ns }

      // Optimistic update
      setLocalRecords(prev => { const n = [...prev]; n[drag.idx] = { ...rec, startDate: ns, endDate: ne } as GanttRecord; return n })

      const body: Record<string, string> = { [dateEndF]: format(ne, 'yyyy-MM-dd') }
      if (drag.mode === 'move') body[dateStartF] = format(ns, 'yyyy-MM-dd')

      try {
        await updateMutation.mutateAsync({ id: rec.id!, data: body })
      } catch {
        // Mutation hook shows toast; react-query will refetch and revert
      }
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => { window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp) }
  }, [drag, zoom, cw, displayRecords, dateStartF, dateEndF, updateMutation])

  // ── Bar style ──────────────────────────────────────────────────────────────
  const todayPx = useMemo(() => dateToPx(startOfDay(new Date()), rangeStart, zoom, cw), [rangeStart, zoom, cw])

  const barStyle = useCallback((rec: GanttRecord, i: number): React.CSSProperties => {
    let l = dateToPx(rec.startDate, rangeStart, zoom, cw)
    let w = Math.max(MIN_BAR_W, dateToPx(rec.endDate, rangeStart, zoom, cw) - l)
    if (drag?.idx === i) {
      if (drag.mode === 'move') l = drag.oL + dragDx; else w = Math.max(MIN_BAR_W, drag.oW + dragDx)
    }
    return {
      position: 'absolute', left: l, top: BAR_PAD, width: w, height: BAR_H, borderRadius: 4,
      backgroundColor: PALETTE[rec.colorIndex], cursor: editable ? 'grab' : 'pointer',
      userSelect: 'none', transition: drag?.idx === i ? 'none' : 'left 0.15s, width 0.15s',
    }
  }, [rangeStart, zoom, cw, drag, dragDx, editable])

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) return (
    <div>
      <div className="flex items-center gap-2 mb-3"><Skeleton className="h-8 w-24" /><Skeleton className="h-8 w-48" /></div>
      <div className="border rounded-md overflow-hidden">
        {[0,1,2,3,4].map(i => (
          <div key={i} className="flex items-center border-b last:border-b-0" style={{ height: ROW_H }}>
            <Skeleton className="h-5 w-40 mx-3" />
            <div className="flex-1 px-2"><Skeleton className="h-5" style={{ width: '50%', marginLeft: `${10 + i * 8}%` }} /></div>
          </div>
        ))}
      </div>
    </div>
  )

  // ── Empty ──────────────────────────────────────────────────────────────────
  if (!displayRecords.length) return (
    <div>
      <GanttToolbar zoom={zoom} setZoom={setZoom} scrollToToday={scrollToToday} t={t} />
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground border rounded-md">
        <CalendarIcon className="h-10 w-10 mb-3 opacity-40" />
        <p className="text-sm">{t('base.gantt.no_records')}</p>
      </div>
    </div>
  )

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <TooltipProvider delayDuration={200}>
      <div>
        <GanttToolbar zoom={zoom} setZoom={setZoom} scrollToToday={scrollToToday} t={t} />
        <div className="flex border rounded-md overflow-hidden bg-background" style={{ height: Math.min(displayRecords.length * ROW_H + ROW_H + 2, 600) }}>

          {/* Left panel */}
          <div className="flex-shrink-0 border-r bg-muted/30" style={{ width: LEFT_W }}>
            <div className="flex items-center px-3 text-xs font-medium text-muted-foreground border-b bg-muted/50" style={{ height: ROW_H }}>
              {t('base.gantt.record')}
            </div>
            <div ref={leftRef} onScroll={() => syncScroll('left')} className="overflow-y-auto" style={{ height: `calc(100% - ${ROW_H}px)` }}>
              {displayRecords.map((r, i) => (
                <div key={r.id} className={cn('flex items-center px-3 border-b text-sm truncate cursor-pointer hover:bg-muted/40', i % 2 ? 'bg-muted/10' : '')}
                  style={{ height: ROW_H }} onClick={() => onNavigate?.('form', r.id)} title={r.title}>{r.title}</div>
              ))}
            </div>
          </div>

          {/* Right panel */}
          <div className="flex-1 min-w-0 flex flex-col">
            {/* Header */}
            <div ref={headerRef} className="overflow-hidden border-b bg-muted/50 flex-shrink-0" style={{ height: ROW_H }}>
              <div className="relative" style={{ width: totalW, height: ROW_H }}>
                {units.map((u, i) => (
                  <div key={i} className={cn('absolute top-0 flex items-center justify-center text-xs text-muted-foreground border-r', zoom === 'day' && isToday(u) && 'font-semibold text-primary')}
                    style={{ left: i * cw, width: cw, height: ROW_H }}>{fmtUnit(u, zoom)}</div>
                ))}
              </div>
            </div>

            {/* Grid + bars */}
            <div ref={rightRef} className="overflow-auto flex-1"
              onScroll={e => { syncScroll('right'); if (headerRef.current) headerRef.current.scrollLeft = (e.target as HTMLElement).scrollLeft }}>
              <div className="relative" style={{ width: totalW, height: displayRecords.length * ROW_H }}>
                {/* Grid lines */}
                {units.map((_, i) => <div key={`v${i}`} className="absolute top-0 bottom-0 border-r border-border/30" style={{ left: i * cw }} />)}
                {displayRecords.map((_, i) => <div key={`h${i}`} className="absolute left-0 right-0 border-b border-border/20" style={{ top: (i + 1) * ROW_H }} />)}
                {displayRecords.map((_, i) => i % 2 === 1 ? <div key={`bg${i}`} className="absolute left-0 right-0 bg-muted/10" style={{ top: i * ROW_H, height: ROW_H }} /> : null)}

                {/* Today line */}
                {todayPx >= 0 && todayPx <= totalW && (
                  <div className="absolute top-0 bottom-0 w-px bg-red-500 z-10" style={{ left: todayPx }}>
                    <div className="absolute -top-0 -left-1 w-2 h-2 rounded-full bg-red-500" />
                  </div>
                )}

                {/* Bars */}
                {displayRecords.map((rec, i) => {
                  const bs = barStyle(rec, i)
                  const dragging = drag?.idx === i
                  return (
                    <div key={rec.id} className="absolute left-0" style={{ top: i * ROW_H, width: totalW, height: ROW_H }}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div style={bs} className={cn('flex items-center overflow-hidden group', dragging && 'opacity-80 shadow-lg z-20')}
                            onMouseDown={e => onBarDown(e, i, 'move')}
                            onClick={e => { if (!dragging) { e.stopPropagation(); onNavigate?.('form', rec.id) } }}>
                            {rec.progress !== undefined && rec.progress > 0 && (
                              <div className="absolute inset-y-0 left-0" style={{
                                width: `${Math.min(100, rec.progress)}%`, backgroundColor: PALETTE_DARK[rec.colorIndex],
                                borderRadius: rec.progress >= 100 ? 4 : '4px 0 0 4px',
                              }} />
                            )}
                            <span className="relative z-10 px-2 text-xs text-white truncate font-medium drop-shadow-sm">{rec.title}</span>
                            {editable && (
                              <div className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize opacity-0 group-hover:opacity-100 flex items-center justify-center"
                                onMouseDown={e => onBarDown(e, i, 'resize')}>
                                <GripVertical className="h-3 w-3 text-white/70" />
                              </div>
                            )}
                          </div>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="text-xs">
                          <p className="font-medium">{rec.title}</p>
                          <p className="text-muted-foreground">{format(rec.startDate, 'MMM d, yyyy')} — {format(rec.endDate, 'MMM d, yyyy')}</p>
                          {rec.progress !== undefined && <p className="text-muted-foreground">{t('base.gantt.complete', { progress: rec.progress })}</p>}
                        </TooltipContent>
                      </Tooltip>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </TooltipProvider>
  )
}

function GanttToolbar({ zoom, setZoom, scrollToToday, t }: { zoom: ZoomLevel; setZoom: (z: ZoomLevel) => void; scrollToToday: () => void; t: (k: string) => string }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <Button variant="outline" size="sm" onClick={scrollToToday}>
        <CalendarIcon className="h-4 w-4 mr-1" />{t('base.gantt.today')}
      </Button>
      <ToggleGroup type="single" value={zoom} onValueChange={v => { if (v) setZoom(v as ZoomLevel) }} size="sm">
        <ToggleGroupItem value="day" className="text-xs">{t('base.gantt.day')}</ToggleGroupItem>
        <ToggleGroupItem value="week" className="text-xs">{t('base.gantt.week')}</ToggleGroupItem>
        <ToggleGroupItem value="month" className="text-xs">{t('base.gantt.month')}</ToggleGroupItem>
      </ToggleGroup>
    </div>
  )
}
