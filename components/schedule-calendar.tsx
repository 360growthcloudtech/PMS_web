"use client"

import { useMemo } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { addDays, getProcedure, NOW_TIME, patientName, procedureName, rooms, staff, TODAY } from "@/lib/data"
import { dayDiff, toMinutes } from "@/lib/data/seed"
import { formatDate, formatTime, weekday } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Appointment, ProcedureCategory } from "@/lib/types"

export type CalendarView = "day" | "week" | "month"
export type ResourceMode = "doctor" | "room" | "therapist"

const START = toMinutes("09:00")
const END = toMinutes("20:00")
const PX = 1.5 // pixels per minute

export const CATEGORY_STYLES: Record<ProcedureCategory | "Consultation", string> = {
  Consultation: "border-l-slate-500 bg-slate-500/10",
  Hair: "border-l-amber-500 bg-amber-500/12",
  Aesthetic: "border-l-rose-500 bg-rose-500/10",
  Skin: "border-l-sky-500 bg-sky-500/10",
  Laser: "border-l-violet-500 bg-violet-500/10",
  Wellness: "border-l-emerald-500 bg-emerald-500/10",
}

function categoryOf(a: Appointment) {
  const p = getProcedure(a.procedureId)
  return p?.roomType === "Consultation" ? "Consultation" : (p?.category ?? "Consultation")
}

/** Assign side-by-side lanes to overlapping appointments within one column. */
function layoutLanes(items: Appointment[]) {
  const sorted = [...items].sort((a, b) => a.start.localeCompare(b.start))
  const laneEnds: number[] = []
  const placed = sorted.map((a) => {
    const s = toMinutes(a.start)
    let lane = laneEnds.findIndex((e) => e <= s)
    if (lane === -1) {
      lane = laneEnds.length
      laneEnds.push(0)
    }
    laneEnds[lane] = toMinutes(a.end)
    return { a, lane }
  })
  return { placed, lanes: Math.max(1, laneEnds.length) }
}

function EventBlock({ a, lane, lanes, onSelect, compact }: { a: Appointment; lane: number; lanes: number; onSelect: (a: Appointment) => void; compact?: boolean }) {
  const top = (toMinutes(a.start) - START) * PX
  const height = Math.max(18, (toMinutes(a.end) - toMinutes(a.start)) * PX - 2)
  const muted = a.status === "Cancelled" || a.status === "No Show"
  return (
    <button
      onClick={() => onSelect(a)}
      className={cn(
        "absolute overflow-hidden rounded-md border-l-[3px] px-1.5 py-1 text-left text-[11px] leading-tight transition hover:z-10 hover:shadow-md",
        CATEGORY_STYLES[categoryOf(a)],
        muted && "opacity-45 line-through",
        a.status === "In Session" && "ring-2 ring-violet-500/60",
        a.status === "Completed" && "opacity-75"
      )}
      style={{ top, height, left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)` }}
      title={`${patientName(a.patientId)} · ${procedureName(a.procedureId)} · ${a.status}`}
    >
      <p className="truncate font-semibold">{patientName(a.patientId)}</p>
      {!compact && height > 30 && <p className="truncate text-muted-foreground">{procedureName(a.procedureId)}</p>}
      {!compact && height > 46 && (
        <p className="truncate text-muted-foreground">
          {formatTime(a.start)} · {a.status}
        </p>
      )}
    </button>
  )
}

function TimeGutter() {
  const hours = []
  for (let m = START; m < END; m += 60) hours.push(m)
  return (
    <div className="relative w-14 shrink-0 border-r" style={{ height: (END - START) * PX }}>
      {hours.map((m) => (
        <span key={m} className="absolute right-2 -translate-y-1/2 text-[10px] text-muted-foreground" style={{ top: Math.max(8, (m - START) * PX) }}>
          {formatTime(`${String(Math.floor(m / 60)).padStart(2, "0")}:00`).replace(":00", "")}
        </span>
      ))}
    </div>
  )
}

function GridLines() {
  const lines = []
  for (let m = START; m < END; m += 30) lines.push(m)
  return (
    <>
      {lines.map((m) => (
        <div
          key={m}
          className={cn("absolute inset-x-0 border-t", m % 60 === 0 ? "border-border" : "border-dashed border-border/50")}
          style={{ top: (m - START) * PX }}
        />
      ))}
    </>
  )
}

function NowLine() {
  return (
    <div className="pointer-events-none absolute inset-x-0 z-20 border-t-2 border-rose-500" style={{ top: (toMinutes(NOW_TIME) - START) * PX }}>
      <span className="absolute -top-1 -left-1 size-2 rounded-full bg-rose-500" />
    </div>
  )
}

function Columns({
  columns,
  onSelect,
  showNow,
}: {
  columns: { key: string; title: string; subtitle?: string; items: Appointment[]; isToday?: boolean }[]
  onSelect: (a: Appointment) => void
  showNow: boolean
}) {
  return (
    <div className="max-h-[70vh] overflow-auto rounded-xl border bg-card">
      <div className="sticky top-0 z-30 flex border-b bg-card">
        <div className="w-14 shrink-0 border-r" />
        {columns.map((c) => (
          <div key={c.key} className={cn("min-w-40 flex-1 border-r px-2 py-2 last:border-r-0", c.isToday && "bg-primary/5")}>
            <p className="truncate text-xs font-semibold">{c.title}</p>
            <p className="truncate text-[11px] text-muted-foreground">{c.subtitle ?? `${c.items.length} appointments`}</p>
          </div>
        ))}
      </div>
      <div className="flex">
        <TimeGutter />
        {columns.map((c) => {
          const { placed, lanes } = layoutLanes(c.items)
          return (
            <div key={c.key} className={cn("relative min-w-40 flex-1 border-r last:border-r-0", c.isToday && "bg-primary/[0.03]")} style={{ height: (END - START) * PX }}>
              <GridLines />
              {(showNow || c.isToday) && <NowLine />}
              {placed.map(({ a, lane }) => (
                <EventBlock key={a.id} a={a} lane={lane} lanes={lanes} onSelect={onSelect} compact={lanes > 2} />
              ))}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function weekStart(date: string) {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay()
  return addDays(date, -((dow + 6) % 7))
}

export function ScheduleCalendar({
  appointments,
  branchId,
  date,
  onDateChange,
  view,
  onViewChange,
  resource,
  onSelect,
  fixedResourceIds,
}: {
  appointments: Appointment[]
  branchId: string
  date: string
  onDateChange: (d: string) => void
  view: CalendarView
  onViewChange: (v: CalendarView) => void
  resource: ResourceMode
  onSelect: (a: Appointment) => void
  /** Restrict day view to these resources (e.g. a single doctor). */
  fixedResourceIds?: string[]
}) {
  const step = view === "day" ? 1 : view === "week" ? 7 : 30

  const dayColumns = useMemo(() => {
    const todays = appointments.filter((a) => a.date === date)
    const resources =
      resource === "room"
        ? rooms.filter((r) => r.branchId === branchId).map((r) => ({ id: r.id, title: r.name, subtitle: r.type }))
        : staff
            .filter((s) => s.branchId === branchId && s.role === resource)
            .map((s) => ({ id: s.id, title: s.name, subtitle: s.speciality }))
    const field = resource === "room" ? "roomId" : resource === "doctor" ? "doctorId" : "therapistId"
    return resources
      .filter((r) => !fixedResourceIds || fixedResourceIds.includes(r.id))
      .map((r) => {
        const items = todays.filter((a) => a[field] === r.id)
        return { key: r.id, title: r.title, subtitle: `${r.subtitle ?? ""} · ${items.length}`, items }
      })
  }, [appointments, branchId, date, resource, fixedResourceIds])

  const weekColumns = useMemo(() => {
    const start = weekStart(date)
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(start, i)
      return { key: d, title: `${weekday(d)} ${formatDate(d).split(" ").slice(0, 2).join(" ")}`, items: appointments.filter((a) => a.date === d), isToday: d === TODAY }
    })
  }, [appointments, date])

  const monthCells = useMemo(() => {
    const first = `${date.slice(0, 8)}01`
    const gridStart = weekStart(first)
    return Array.from({ length: 42 }, (_, i) => {
      const d = addDays(gridStart, i)
      return { date: d, inMonth: d.slice(0, 7) === date.slice(0, 7), items: appointments.filter((a) => a.date === d).sort((a, b) => a.start.localeCompare(b.start)) }
    })
  }, [appointments, date])

  const label =
    view === "day"
      ? `${weekday(date)}, ${formatDate(date)}`
      : view === "week"
        ? `${formatDate(weekStart(date))} – ${formatDate(addDays(weekStart(date), 6))}`
        : formatDate(`${date.slice(0, 8)}01`).split(" ").slice(1).join(" ")

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" aria-label="Previous" onClick={() => onDateChange(addDays(date, -step))}>
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="sm" onClick={() => onDateChange(TODAY)}>
            Today
          </Button>
          <Button variant="outline" size="icon-sm" aria-label="Next" onClick={() => onDateChange(addDays(date, step))}>
            <ChevronRight />
          </Button>
        </div>
        <span className="font-medium">{label}</span>
        {date !== TODAY && <span className="text-xs text-muted-foreground">({dayDiff(date, TODAY) > 0 ? "+" : ""}{dayDiff(date, TODAY)} days)</span>}
        <ToggleGroup type="single" variant="outline" size="sm" value={view} onValueChange={(v) => v && onViewChange(v as CalendarView)} className="ml-auto">
          <ToggleGroupItem value="day">Day</ToggleGroupItem>
          <ToggleGroupItem value="week">Week</ToggleGroupItem>
          <ToggleGroupItem value="month">Month</ToggleGroupItem>
        </ToggleGroup>
      </div>

      {view === "day" && <Columns columns={dayColumns} onSelect={onSelect} showNow={date === TODAY} />}
      {view === "week" && <Columns columns={weekColumns} onSelect={onSelect} showNow={false} />}
      {view === "month" && (
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="grid grid-cols-7 border-b bg-muted/40 text-xs font-medium text-muted-foreground">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="px-2 py-1.5">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthCells.map((c) => (
              <button
                key={c.date}
                onClick={() => {
                  onDateChange(c.date)
                  onViewChange("day")
                }}
                className={cn(
                  "min-h-24 border-r border-b p-1.5 text-left align-top transition hover:bg-muted/50 [&:nth-child(7n)]:border-r-0",
                  !c.inMonth && "bg-muted/20 text-muted-foreground",
                  c.date === TODAY && "bg-primary/5"
                )}
              >
                <div className="flex items-center justify-between">
                  <span className={cn("text-xs font-medium", c.date === TODAY && "flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground")}>
                    {Number(c.date.slice(8))}
                  </span>
                  {c.items.length > 0 && <span className="text-[10px] text-muted-foreground">{c.items.length}</span>}
                </div>
                <div className="mt-1 space-y-0.5">
                  {c.items.slice(0, 3).map((a) => (
                    <div key={a.id} className={cn("truncate rounded border-l-2 px-1 text-[10px]", CATEGORY_STYLES[categoryOf(a)])}>
                      {formatTime(a.start)} {patientName(a.patientId).split(" ")[0]}
                    </div>
                  ))}
                  {c.items.length > 3 && <p className="text-[10px] text-muted-foreground">+{c.items.length - 3} more</p>}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
        {Object.entries(CATEGORY_STYLES).map(([k, cls]) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className={cn("size-3 rounded-sm border-l-[3px]", cls)} />
            {k}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-rose-500" /> Now
        </span>
      </div>
    </div>
  )
}
