"use client"

import { useMemo, useState } from "react"
import dayjs from "dayjs"
import { Select as MantineSelect } from "@mantine/core"
import { DatePickerInput } from "@mantine/dates"
import { CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin, Stethoscope, UserRound } from "lucide-react"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { addDays, getPatient, getProcedure, getRoom, NOW_TIME, patientName, procedureName, rooms, staff, staffName, TODAY } from "@/lib/data"
import { dayDiff, toMinutes } from "@/lib/data/seed"
import { formatDate, formatTime, weekday } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Appointment, AppointmentStatus, ProcedureCategory } from "@/lib/types"

export type CalendarView = "day" | "week" | "month"
export type ResourceMode = "both" | "doctor" | "room" | "therapist"
export type ColorMode = "category" | "status"

const START = toMinutes("09:00")
const END = toMinutes("20:00")
const PX = 1.75 // pixels per minute

export const CATEGORY_STYLES: Record<ProcedureCategory | "Consultation", string> = {
  Consultation: "border-l-slate-500 bg-slate-500/12",
  Hair: "border-l-amber-500 bg-amber-500/15",
  Aesthetic: "border-l-rose-500 bg-rose-500/12",
  Skin: "border-l-sky-500 bg-sky-500/12",
  Laser: "border-l-violet-500 bg-violet-500/12",
  Wellness: "border-l-emerald-500 bg-emerald-500/12",
}

export const STATUS_STYLES: Record<AppointmentStatus, string> = {
  Booked: "border-l-slate-400 bg-slate-400/15",
  Confirmed: "border-l-sky-500 bg-sky-500/15",
  Arrived: "border-l-amber-500 bg-amber-500/15",
  Waiting: "border-l-orange-500 bg-orange-500/15",
  "In Session": "border-l-violet-600 bg-violet-600/15",
  Completed: "border-l-emerald-500 bg-emerald-500/15",
  Cancelled: "border-l-rose-400 bg-rose-400/10",
  "No Show": "border-l-red-600 bg-red-600/12",
}

function categoryOf(a: Appointment) {
  const p = getProcedure(a.procedureId)
  return p?.roomType === "Consultation" ? "Consultation" : (p?.category ?? "Consultation")
}

function colorClassOf(a: Appointment, colorMode: ColorMode) {
  return colorMode === "status" ? STATUS_STYLES[a.status] : CATEGORY_STYLES[categoryOf(a)]
}

/** Assign side-by-side lanes to overlapping appointments within one column and flag true overlaps. */
function layoutLanes(items: Appointment[], requireSameResource = false) {
  const sorted = [...items].sort((a, b) => a.start.localeCompare(b.start))
  const laneEnds: number[] = []
  const placed = sorted.map((a) => {
    const s = toMinutes(a.start)
    const e = toMinutes(a.end)
    let lane = laneEnds.findIndex((endMin) => endMin <= s)
    if (lane === -1) {
      lane = laneEnds.length
      laneEnds.push(0)
    }
    laneEnds[lane] = e
    const isOverlapping = sorted.some(
      (other) =>
        other.id !== a.id &&
        !["Cancelled", "No Show"].includes(other.status) &&
        !["Cancelled", "No Show"].includes(a.status) &&
        toMinutes(other.start) < e &&
        toMinutes(other.end) > s &&
        (!requireSameResource ||
          other.doctorId === a.doctorId ||
          other.roomId === a.roomId ||
          (!!a.therapistId && other.therapistId === a.therapistId))
    )
    return { a, lane, isOverlapping }
  })
  return {
    placed,
    lanes: Math.max(1, laneEnds.length),
    overlapCount: placed.filter((p) => p.isOverlapping).length,
  }
}

function EventBlock({
  a,
  lane,
  lanes,
  isOverlapping,
  colorMode,
  onSelect,
  compact,
}: {
  a: Appointment
  lane: number
  lanes: number
  isOverlapping: boolean
  colorMode: ColorMode
  onSelect: (a: Appointment) => void
  compact?: boolean
}) {
  const top = (toMinutes(a.start) - START) * PX
  const height = Math.max(18, (toMinutes(a.end) - toMinutes(a.start)) * PX - 2)
  const muted = a.status === "Cancelled" || a.status === "No Show"
  const patient = getPatient(a.patientId)
  const proc = getProcedure(a.procedureId)
  const room = getRoom(a.roomId)

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          onClick={(e) => {
            e.stopPropagation()
            onSelect(a)
          }}
          className={cn(
            "absolute overflow-hidden rounded-lg border border-border/50 border-l-[3px] px-2 py-1 text-left text-[11px] leading-tight shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:z-10 hover:border-border hover:shadow-md",
            colorClassOf(a, colorMode),
            muted && "opacity-45 line-through",
            a.status === "In Session" && "ring-2 ring-violet-500/60",
            isOverlapping && "ring-1 ring-amber-500/80 border-amber-500/50",
            a.status === "Completed" && "opacity-80"
          )}
          style={{ top, height, left: `calc(${(lane / lanes) * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)` }}
        >
          <div className="flex items-center justify-between gap-1">
            <p className="truncate font-semibold">{patientName(a.patientId)}</p>
            {isOverlapping &&
              (compact || lanes > 1 ? (
                <span className="size-2 shrink-0 rounded-full bg-amber-500" title="Overlapping slot" />
              ) : (
                <span className="shrink-0 rounded bg-amber-500/90 px-1 py-0.5 text-[8px] font-bold text-white">
                  OVERLAP
                </span>
              ))}
          </div>
          {!compact && height > 30 && <p className="truncate text-muted-foreground">{procedureName(a.procedureId)}</p>}
          {!compact && height > 46 && (
            <p className="truncate text-muted-foreground">
              {formatTime(a.start)} · {a.status}
            </p>
          )}
        </button>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={6} className="w-72 rounded-xl border bg-popover p-3 text-popover-foreground shadow-xl [&>svg]:hidden">
        <div className="space-y-2 text-xs">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-sm font-semibold">{patient?.name ?? patientName(a.patientId)}</p>
              <p className="font-mono text-[11px] text-muted-foreground">
                {patient?.uhid} · {patient?.phone}
              </p>
            </div>
            <StatusBadge status={a.status} />
          </div>
          <div className="rounded-md bg-muted/60 px-2 py-1.5">
            <p className="font-medium">{proc?.name ?? procedureName(a.procedureId)}</p>
            <p className="text-[11px] text-muted-foreground">
              {proc?.category ?? a.type} · {a.source} booking
            </p>
          </div>
          <div className="grid gap-1 text-[11px] text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <Clock className="size-3.5 shrink-0" />
              <span className="text-foreground font-medium">
                {formatTime(a.start)} – {formatTime(a.end)}
              </span>
              {proc && <span>({proc.duration} min)</span>}
            </div>
            <div className="flex items-center gap-1.5">
              <Stethoscope className="size-3.5 shrink-0" />
              <span>Doctor: {staffName(a.doctorId)}</span>
            </div>
            {a.therapistId && (
              <div className="flex items-center gap-1.5">
                <UserRound className="size-3.5 shrink-0" />
                <span>Therapist: {staffName(a.therapistId)}</span>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <MapPin className="size-3.5 shrink-0" />
              <span>Room: {room?.name ?? "—"}</span>
            </div>
          </div>
          {isOverlapping && (
            <p className="rounded bg-amber-500/15 px-2 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-300">
              Overlapping appointment in this time slot
            </p>
          )}
          <p className="border-t pt-1.5 text-[10px] text-muted-foreground">Click appointment to view or update status</p>
        </div>
      </TooltipContent>
    </Tooltip>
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

export interface CalendarColumn {
  key: string
  title: string
  subtitle?: string
  items: Appointment[]
  isToday?: boolean
  date?: string
  doctorId?: string
  therapistId?: string
  roomId?: string
}

function snapToSlot(offsetY: number) {
  const rawMinutes = START + offsetY / PX
  const snapped = Math.max(START, Math.min(END - 30, Math.floor(rawMinutes / 15) * 15))
  const hh = String(Math.floor(snapped / 60)).padStart(2, "0")
  const mm = String(snapped % 60).padStart(2, "0")
  return `${hh}:${mm}`
}

function Columns({
  columns,
  colorMode,
  onSelect,
  onSlotClick,
  showNow,
  weekMode = false,
}: {
  columns: CalendarColumn[]
  colorMode: ColorMode
  onSelect: (a: Appointment) => void
  onSlotClick?: (slot: { date?: string; start: string; doctorId?: string; therapistId?: string; roomId?: string }) => void
  showNow: boolean
  weekMode?: boolean
}) {
  const layouts = columns.map((c) => ({ col: c, ...layoutLanes(c.items, weekMode) }))
  const colWidthClass = weekMode ? "min-w-52" : "min-w-48"
  return (
    <div className="max-h-[72vh] overflow-auto rounded-xl border bg-card shadow-xs">
      <div className="sticky top-0 z-30 flex border-b bg-card/95 backdrop-blur-xs">
        <div className="w-14 shrink-0 border-r" />
        {layouts.map(({ col: c, overlapCount }) => (
          <div key={c.key} className={cn(colWidthClass, "flex-1 border-r px-3 py-2.5 last:border-r-0", c.isToday && "bg-primary/5")}>
            <div className="flex items-center justify-between gap-1.5">
              <p className="truncate text-xs font-semibold">{c.title}</p>
              {overlapCount > 0 && (
                <span className="shrink-0 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                  {overlapCount} overlap
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{c.subtitle ?? `${c.items.length} appointments`}</p>
          </div>
        ))}
      </div>
      <div className="flex">
        <TimeGutter />
        {layouts.map(({ col: c, placed, lanes }) => (
          <div
            key={c.key}
            title={onSlotClick ? "Click any empty slot to book an appointment" : undefined}
            onClick={(e) => {
              if (!onSlotClick) return
              const rect = e.currentTarget.getBoundingClientRect()
              const start = snapToSlot(e.clientY - rect.top)
              onSlotClick({ date: c.date, start, doctorId: c.doctorId, therapistId: c.therapistId, roomId: c.roomId })
            }}
            className={cn(
              colWidthClass,
              "relative flex-1 border-r last:border-r-0",
              c.isToday && "bg-primary/[0.03]",
              onSlotClick && "cursor-cell hover:bg-primary/[0.02]"
            )}
            style={{ height: (END - START) * PX }}
          >
            <GridLines />
            {(showNow || c.isToday) && <NowLine />}
            {placed.map(({ a, lane, isOverlapping }) => (
              <EventBlock key={`${c.key}-${a.id}`} a={a} lane={lane} lanes={lanes} isOverlapping={isOverlapping} colorMode={colorMode} onSelect={onSelect} compact={lanes > 1} />
            ))}
          </div>
        ))}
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
  onSlotClick,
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
  onSlotClick?: (slot: { date: string; start: string; doctorId?: string; therapistId?: string; roomId?: string }) => void
  /** Restrict day view to these resources (e.g. a single doctor). */
  fixedResourceIds?: string[]
}) {
  const [colorMode, setColorMode] = useState<ColorMode>("category")
  const step = view === "day" ? 1 : view === "week" ? 7 : 30

  const dayColumns = useMemo<CalendarColumn[]>(() => {
    const todays = appointments.filter((a) => a.date === date)
    if (resource === "both") {
      const docs = staff
        .filter((s) => s.branchId === branchId && s.role === "doctor")
        .filter((r) => !fixedResourceIds || fixedResourceIds.includes(r.id))
        .map((s) => {
          const items = todays.filter((a) => a.doctorId === s.id)
          return { key: `doc-${s.id}`, title: s.name, subtitle: `Doctor · ${s.speciality ?? "General"} · ${items.length}`, items, date, doctorId: s.id }
        })
      const thers = staff
        .filter((s) => s.branchId === branchId && s.role === "therapist")
        .filter((r) => !fixedResourceIds || fixedResourceIds.includes(r.id))
        .map((s) => {
          const items = todays.filter((a) => a.therapistId === s.id)
          return { key: `ther-${s.id}`, title: s.name, subtitle: `Therapist · ${s.speciality ?? "Therapy"} · ${items.length}`, items, date, therapistId: s.id }
        })
      return [...docs, ...thers]
    }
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
        return {
          key: r.id,
          title: r.title,
          subtitle: `${r.subtitle ?? ""} · ${items.length}`,
          items,
          date,
          doctorId: resource === "doctor" ? r.id : undefined,
          therapistId: resource === "therapist" ? r.id : undefined,
          roomId: resource === "room" ? r.id : undefined,
        }
      })
  }, [appointments, branchId, date, resource, fixedResourceIds])

  const weekColumns = useMemo<CalendarColumn[]>(() => {
    const start = weekStart(date)
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(start, i)
      return { key: d, title: `${weekday(d)} ${formatDate(d).split(" ").slice(0, 2).join(" ")}`, items: appointments.filter((a) => a.date === d), isToday: d === TODAY, date: d }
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
    <TooltipProvider delayDuration={150}>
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
        {view === "day" ? (
          <DatePickerInput
            size="xs"
            leftSection={<CalendarDays className="size-3.5" />}
            value={dayjs(date).toDate()}
            onChange={(d) => d && onDateChange(dayjs(d).format("YYYY-MM-DD"))}
            valueFormat="ddd, DD MMM YYYY"
            className="w-44"
            aria-label="Jump to date"
          />
        ) : (
          <span className="text-sm font-medium">{label}</span>
        )}
        {date !== TODAY && <span className="text-xs text-muted-foreground">({dayDiff(date, TODAY) > 0 ? "+" : ""}{dayDiff(date, TODAY)}d)</span>}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <MantineSelect
            size="xs"
            aria-label="Colour by"
            value={colorMode}
            onChange={(v) => v && setColorMode(v as ColorMode)}
            data={[
              { value: "category", label: "Colour: Category" },
              { value: "status", label: "Colour: Status" },
            ]}
            allowDeselect={false}
            className="w-36"
          />
          <MantineSelect
            size="xs"
            aria-label="Calendar view"
            value={view}
            onChange={(v) => v && onViewChange(v as CalendarView)}
            data={[
              { value: "day", label: "View: Day" },
              { value: "week", label: "View: Week" },
              { value: "month", label: "View: Month" },
            ]}
            allowDeselect={false}
            className="w-32"
          />
        </div>
      </div>

      {view === "day" && (
        <Columns
          columns={dayColumns}
          colorMode={colorMode}
          onSelect={onSelect}
          onSlotClick={onSlotClick ? (s) => onSlotClick({ ...s, date: s.date ?? date }) : undefined}
          showNow={date === TODAY}
        />
      )}
      {view === "week" && (
        <Columns
          columns={weekColumns}
          colorMode={colorMode}
          onSelect={onSelect}
          onSlotClick={onSlotClick ? (s) => onSlotClick({ ...s, date: s.date ?? date }) : undefined}
          showNow={false}
          weekMode
        />
      )}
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
                    <div key={a.id} className={cn("truncate rounded border-l-2 px-1 text-[10px]", colorClassOf(a, colorMode))}>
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
        {Object.entries(colorMode === "status" ? STATUS_STYLES : CATEGORY_STYLES).map(([k, cls]) => (
          <span key={k} className="flex items-center gap-1.5">
            <span className={cn("size-3 rounded-sm border-l-[3px]", cls)} />
            {k}
          </span>
        ))}
        <span className="flex items-center gap-1.5">
          <span className="rounded bg-amber-500/90 px-1 text-[9px] font-bold text-white">OVERLAP</span> Overlapping slot
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-rose-500" /> Now
        </span>
      </div>
      </div>
    </TooltipProvider>
  )
}
