"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import dayjs from "dayjs"
import { toast } from "sonner"
import { DatePicker } from "@mantine/dates"
import { ArrowLeftToLine, ArrowRightToLine, ChevronDown, ChevronLeft, ChevronRight, Printer, Search, X } from "lucide-react"
import { AppointmentPopover } from "@/components/appointment-popover"
import { useAppointments } from "@/components/appointment-store"
import { useBranch } from "@/components/branch-context"
import { BlockCalendarDialog } from "@/components/block-calendar-dialog"
import { ScheduleAgenda } from "@/components/schedule-agenda"
import { saveCalendar, useClinicSettings, type CalendarSettings } from "@/components/use-clinic-settings"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { isMovable, moveProblem, useMoveAppointment, type MoveTarget } from "@/components/use-move-appointment"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { addDays, branchName, getPatient, getProcedure, NOW_TIME, patientName, procedures, staffName, TODAY } from "@/lib/data"
import { branchTeam, categoryColor, categoryColors, categoryOf } from "@/lib/calendar-colors"
import { addMinutes, dayDiff, toMinutes } from "@/lib/data/seed"
import { ROOM_STATE_COLORS, roomStatusNow } from "@/lib/rooms"
import { formatDate, formatDateShort, formatTime, weekday } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Appointment, AppointmentStatus, CalendarBlock } from "@/lib/types"

export type CalendarView = "day" | "week" | "month"
type ResourceMode = "both" | "doctor" | "room" | "therapist"
type ColorMode = "doctor" | "category" | "status"

export interface CalendarSlot {
  date: string
  start: string
  doctorId?: string
  therapistId?: string
  roomId?: string
}

const OPEN = "09:00"
const START = toMinutes(OPEN)
const END = toMinutes("20:00")
const ALL = "all"
const INACTIVE: AppointmentStatus[] = ["Cancelled", "No Show"]

const STATUS_COLORS: Record<AppointmentStatus, string> = {
  Booked: "#94a3b8",
  Confirmed: "#0ea5e9",
  Arrived: "#f59e0b",
  Waiting: "#f97316",
  "In Session": "#7c3aed",
  Completed: "#10b981",
  Cancelled: "#fb7185",
  "No Show": "#dc2626",
}

const tint = (color: string) => ({ borderLeftColor: color, backgroundColor: `color-mix(in oklab, ${color} 30%, var(--card))` })

/** True when both bookings are live, overlap in time and share a doctor, therapist or room. */
function clashes(a: Appointment, b: Appointment) {
  return (
    a.id !== b.id &&
    a.date === b.date &&
    !INACTIVE.includes(a.status) &&
    !INACTIVE.includes(b.status) &&
    a.start < b.end &&
    b.start < a.end &&
    (a.doctorId === b.doctorId || a.roomId === b.roomId || (!!a.therapistId && a.therapistId === b.therapistId))
  )
}

/** Place overlapping appointments side by side; each overlapping group gets only the lanes it needs. */
function layoutLanes(items: Appointment[]) {
  const sorted = [...items].sort((a, b) => a.start.localeCompare(b.start) || b.end.localeCompare(a.end))
  const placed: { a: Appointment; lane: number; lanes: number }[] = []
  let group: { a: Appointment; lane: number; lanes: number }[] = []
  let laneEnds: string[] = []
  let groupEnd = ""
  const closeGroup = () => {
    for (const p of group) p.lanes = laneEnds.length
    placed.push(...group)
    group = []
    laneEnds = []
    groupEnd = ""
  }
  for (const a of sorted) {
    if (group.length && a.start >= groupEnd) closeGroup()
    let lane = laneEnds.findIndex((end) => end <= a.start)
    if (lane === -1) lane = laneEnds.length
    laneEnds[lane] = a.end
    if (a.end > groupEnd) groupEnd = a.end
    group.push({ a, lane, lanes: 1 })
  }
  closeGroup()
  return placed
}

/** First day of the seven shown with `date`: its Monday, or counted in weeks from today. */
const weekFrom = (date: string, first: CalendarSettings["firstDay"]) => (first === "monday" ? weekStart(date) : addDays(TODAY, Math.floor(dayjs(date).diff(dayjs(TODAY), "day") / 7) * 7))

export function weekStart(date: string) {
  const dow = new Date(`${date}T00:00:00Z`).getUTCDay()
  return addDays(date, -((dow + 6) % 7))
}

function periodOf(view: CalendarView, date: string, firstDay: CalendarSettings["firstDay"]) {
  if (view === "day") return { from: date, to: date, label: `${weekday(date)}, ${formatDate(date)}` }
  if (view === "week") {
    const from = weekFrom(date, firstDay)
    const to = addDays(from, 6)
    const sameMonth = from.slice(0, 7) === to.slice(0, 7)
    return { from, to, label: `${sameMonth ? Number(from.slice(8)) : formatDateShort(from)} – ${formatDate(to)}` }
  }
  const first = dayjs(date).startOf("month")
  return { from: first.format("YYYY-MM-DD"), to: first.endOf("month").format("YYYY-MM-DD"), label: first.format("MMMM YYYY") }
}

interface CalendarColumn {
  key: string
  title: string
  subtitle?: string
  date: string
  items: Appointment[]
  blocks: CalendarBlock[]
  highlight: boolean
  doctorId?: string
  therapistId?: string
  roomId?: string
}

// Mantine's global stylesheet sets button fonts outside any CSS layer, so font
// utilities placed directly on a <button> below need the `!` modifier.
type SelectHandler = (a: Appointment, anchor: HTMLElement) => void

function EventBlock({
  a,
  lane,
  lanes,
  px,
  color,
  overlapping,
  selected,
  onSelect,
  dragging,
  onDragStart,
}: {
  a: Appointment
  lane: number
  lanes: number
  px: number
  color: string
  overlapping: boolean
  selected: boolean
  onSelect: SelectHandler
  dragging: boolean
  /** Set when this appointment can be dragged. */
  onDragStart?: (e: React.PointerEvent<HTMLElement>) => void
}) {
  const height = Math.max(16, (toMinutes(a.end) - toMinutes(a.start)) * px - 1)
  const patient = getPatient(a.patientId)
  const isNew = !!patient && dayDiff(a.date, patient.registeredOn) <= 30
  const label = `${patientName(a.patientId)}, ${formatTime(a.start)} – ${formatTime(a.end)}, ${staffName(a.doctorId)}, ${a.status}${overlapping ? ", overlapping slot" : ""}`
  return (
    <button
      title={label}
      aria-label={label}
      onPointerDown={onDragStart}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(a, e.currentTarget)
      }}
      className={cn(
        "absolute flex flex-col items-start overflow-hidden rounded-[3px] border-l-4 px-1 py-0.5 text-left text-[11px]! leading-[1.3]! text-foreground transition hover:z-10 hover:shadow-md focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring",
        INACTIVE.includes(a.status) && "line-through opacity-50",
        selected && "z-10 shadow-md ring-2 ring-ring",
        onDragStart && "cursor-grab! select-none",
        dragging && "opacity-40"
      )}
      style={{
        ...tint(color),
        top: (toMinutes(a.start) - START) * px,
        height,
        left: `${(lane / lanes) * 100}%`,
        width: `calc(${100 / lanes}% - 1px)`,
      }}
    >
      <span className="flex w-full items-center gap-1">
        {isNew && <span className="shrink-0 rounded-[2px] bg-green-700 px-1 text-[9px] leading-[14px] font-bold text-white">N</span>}
        <span className="truncate font-medium">{patientName(a.patientId)}</span>
        {overlapping && <span className="ml-auto size-1.5 shrink-0 rounded-full bg-amber-500" />}
      </span>
      {height >= 32 && <span className="w-full truncate text-[10px]">{formatTime(a.start)}</span>}
      {height >= 60 && lanes < 3 && <span className="w-full truncate text-[10px] text-muted-foreground">{getProcedure(a.procedureId)?.name}</span>}
    </button>
  )
}

function TimeGrid({
  columns,
  weekly,
  slot,
  colorOf,
  staffColor,
  overlapIds,
  selectedId,
  onSelect,
  onSlotClick,
  onMove,
  onRemoveBlock,
  panelOpen,
  onTogglePanel,
}: {
  columns: CalendarColumn[]
  weekly: boolean
  slot: number
  colorOf: (a: Appointment) => string
  staffColor: (id?: string) => string
  overlapIds: Set<string>
  selectedId?: string
  onSelect: SelectHandler
  onSlotClick?: (slot: CalendarSlot) => void
  onMove?: (a: Appointment, to: MoveTarget) => void
  onRemoveBlock: (id: string) => void
  /** null while it follows the screen size. */
  panelOpen: boolean | null
  onTogglePanel: () => void
}) {
  const scroller = useRef<HTMLDivElement>(null)
  const px = 36 / slot
  const height = (END - START) * px
  const slots = Array.from({ length: (END - START) / slot }, (_, i) => addMinutes(OPEN, i * slot))
  const layouts = useMemo(() => columns.map((c) => layoutLanes(c.items)), [columns])

  const columnEls = useRef<(HTMLDivElement | null)[]>([])
  const { drag, startDrag } = useEventDrag({ scroller, columnEls, columns, slot, weekly, onMove })

  // Open on the current time instead of the top of the day.
  useEffect(() => {
    scroller.current?.scrollTo({ top: (toMinutes(NOW_TIME) - START - 45) * px })
  }, [px])

  const width = cn("flex-1 border-r last:border-r-0", weekly ? "min-w-21" : "min-w-28")
  return (
    <div ref={scroller} className={cn("h-full overflow-auto bg-card print:h-auto print:overflow-visible", drag && "select-none [&_*]:cursor-grabbing!")}>
      <div className="w-max min-w-full">
        <div className="sticky top-0 z-30 border-b bg-card shadow-xs">
          <div className="flex h-12 border-b">
            <div className="sticky left-0 z-10 flex w-17 shrink-0 items-center justify-center border-r bg-card">
              <Button variant="ghost" size="icon-sm" aria-label="Show or hide filters" onClick={onTogglePanel}>
                <ArrowLeftToLine className={cn(panelOpen === null ? "max-lg:hidden" : !panelOpen && "hidden")} />
                <ArrowRightToLine className={cn(panelOpen === null ? "lg:hidden" : panelOpen && "hidden")} />
              </Button>
            </div>
            {columns.map((c) => (
              <div
                key={c.key}
                className={cn(width, "flex w-0 flex-col items-center justify-center px-1 text-xs text-muted-foreground", c.highlight && "rounded-sm bg-slate-600 font-medium text-white")}
              >
                <span className="max-w-full truncate">{c.title}</span>
                {c.subtitle && <span className="max-w-full truncate text-[10px]">{c.subtitle}</span>}
              </div>
            ))}
          </div>
          <div className="flex min-h-7">
            <div className="sticky left-0 z-10 w-17 shrink-0 border-r bg-card py-1.5 pr-2 text-right text-[11px] text-muted-foreground">all-day</div>
            {columns.map((c) => (
              <div key={c.key} className={cn(width, "w-0 space-y-0.5 p-0.5", c.highlight && "bg-amber-500/10")}>
                {c.blocks
                  .filter((b) => b.allDay)
                  .map((b) => (
                    <BlockChip key={b.id} block={b} color={staffColor(b.doctorId)} onRemove={onRemoveBlock} />
                  ))}
              </div>
            ))}
          </div>
        </div>

        <div className="flex">
          <div className="sticky left-0 z-20 w-17 shrink-0 border-r bg-card" style={{ height }}>
            {slots.map((t, i) => (
              <span key={t} className="absolute right-2 text-[10px] whitespace-nowrap text-muted-foreground tabular-nums" style={{ top: i * 36 + 3 }}>
                {formatTime(t)}
              </span>
            ))}
          </div>
          {columns.map((c, ci) => {
            const bookable = !!onSlotClick && c.date >= TODAY
            return (
              <div
                key={c.key}
                ref={(el) => {
                  columnEls.current[ci] = el
                }}
                onClick={(e) => {
                  if (!bookable) return
                  const y = e.clientY - e.currentTarget.getBoundingClientRect().top
                  const start = slots[Math.max(0, Math.min(slots.length - 1, Math.floor(y / 36)))]
                  onSlotClick({ date: c.date, start, doctorId: c.doctorId, therapistId: c.therapistId, roomId: c.roomId })
                }}
                className={cn(width, "relative w-0", c.highlight && "bg-amber-500/10", bookable && "cursor-cell")}
                style={{ height, backgroundImage: "linear-gradient(to bottom, var(--border) 1px, transparent 1px)", backgroundSize: "100% 36px" }}
              >
                {c.blocks.map((b) => (
                  <div
                    key={b.id}
                    title={`Blocked: ${b.doctorId ? staffName(b.doctorId) : "All doctors"}, ${b.reason}`}
                    className={cn("absolute left-0 border-l-4 bg-muted-foreground/20", !b.doctorId || c.doctorId ? "right-0" : "w-2.5")}
                    style={{ top: (toMinutes(b.start) - START) * px, height: (toMinutes(b.end) - toMinutes(b.start)) * px, borderLeftColor: staffColor(b.doctorId) }}
                  >
                    {!b.allDay && (!b.doctorId || c.doctorId) && <BlockChip block={b} color={staffColor(b.doctorId)} onRemove={onRemoveBlock} />}
                  </div>
                ))}
                {c.date === TODAY && (
                  <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-rose-500" style={{ top: (toMinutes(NOW_TIME) - START) * px }}>
                    <span className="absolute -top-[5px] -left-1 size-2 rounded-full bg-rose-500" />
                  </div>
                )}
                {drag?.target?.column === ci && <DropPreview a={drag.a} start={drag.target.start} problem={drag.target.problem} px={px} color={colorOf(drag.a)} />}
                {/* Leaves a free strip on the right so busy slots can still be clicked. */}
                <div className={cn("pointer-events-none absolute inset-y-0 right-2 [&>*]:pointer-events-auto", c.blocks.length ? "left-3" : "left-0.5")}>
                  {layouts[ci].map(({ a, lane, lanes }) => (
                    <EventBlock
                      key={a.id}
                      a={a}
                      lane={lane}
                      lanes={lanes}
                      px={px}
                      color={colorOf(a)}
                      overlapping={overlapIds.has(a.id)}
                      selected={selectedId === a.id}
                      onSelect={onSelect}
                      dragging={drag?.a.id === a.id}
                      onDragStart={onMove && isMovable(a) ? (e) => startDrag(e, a, ci) : undefined}
                    />
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

interface DropTarget {
  column: number
  start: string
  problem?: string
}

const columnKind = (c: CalendarColumn, weekly: boolean) => (weekly ? "day" : c.doctorId ? "doctor" : c.therapistId ? "therapist" : "room")

/** Drag an appointment to another time or column. Mouse and pen only, so touch still scrolls the grid. */
function useEventDrag({
  scroller,
  columnEls,
  columns,
  slot,
  weekly,
  onMove,
}: {
  scroller: React.RefObject<HTMLDivElement | null>
  columnEls: React.RefObject<(HTMLDivElement | null)[]>
  columns: CalendarColumn[]
  slot: number
  weekly: boolean
  onMove?: (a: Appointment, to: MoveTarget) => void
}) {
  const [drag, setDrag] = useState<{ a: Appointment; target: DropTarget | null } | null>(null)
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])

  const startDrag = (e: React.PointerEvent<HTMLElement>, a: Appointment, from: number) => {
    if (!onMove || e.button !== 0 || e.pointerType === "touch") return
    stop.current?.()
    const origin = { x: e.clientX, y: e.clientY }
    const grabY = e.clientY - e.currentTarget.getBoundingClientRect().top
    const duration = toMinutes(a.end) - toMinutes(a.start)
    let pointer = origin
    let active = false
    let target: DropTarget | null = null
    let frame = 0

    const slotOf = (t: DropTarget): MoveTarget => {
      const { date, doctorId, therapistId, roomId } = columns[t.column]
      return { date, start: t.start, doctorId, therapistId, roomId }
    }
    const locate = (): DropTarget | null => {
      const view = scroller.current?.getBoundingClientRect()
      if (!view || pointer.x < view.left || pointer.x > view.right || pointer.y < view.top || pointer.y > view.bottom) return null
      const column = columns.findIndex((_, i) => {
        const r = columnEls.current[i]?.getBoundingClientRect()
        return !!r && pointer.x >= r.left && pointer.x < r.right
      })
      if (column === -1) return null
      const offset = pointer.y - grabY - columnEls.current[column]!.getBoundingClientRect().top
      const minutes = Math.round(((offset / 36) * slot) / 15) * 15
      const start = addMinutes(OPEN, Math.max(0, Math.min(Math.floor((END - START - duration) / 15) * 15, minutes)))
      const problem =
        columnKind(columns[column], weekly) !== columnKind(columns[from], weekly)
          ? `Drop it on a ${columnKind(columns[from], weekly)} column`
          : moveProblem(a, slotOf({ column, start }))
      return { column, start, problem }
    }
    const update = () => {
      const next = locate()
      if (next?.column === target?.column && next?.start === target?.start) return
      target = next
      setDrag({ a, target })
    }
    // Keeps scrolling while the pointer rests near an edge of the grid.
    const autoScroll = () => {
      const el = scroller.current
      if (el) {
        const r = el.getBoundingClientRect()
        const near = (before: number, after: number) => (before < 36 ? -10 : after < 36 ? 10 : 0)
        const dy = near(pointer.y - r.top - 76, r.bottom - pointer.y)
        const dx = near(pointer.x - r.left - 68, r.right - pointer.x)
        if (dx || dy) {
          el.scrollBy(dx, dy)
          update()
        }
      }
      frame = requestAnimationFrame(autoScroll)
    }
    const onPointerMove = (ev: PointerEvent) => {
      pointer = { x: ev.clientX, y: ev.clientY }
      if (!active) {
        if (Math.hypot(pointer.x - origin.x, pointer.y - origin.y) < 5) return
        active = true
        frame = requestAnimationFrame(autoScroll)
      }
      update()
    }
    const swallowClick = (ev: MouseEvent) => {
      ev.stopPropagation()
      ev.preventDefault()
    }
    const finish = () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("pointerup", onPointerUp)
      window.removeEventListener("pointercancel", finish)
      window.removeEventListener("keydown", onKeyDown, true)
      stop.current = null
      setDrag(null)
    }
    const onPointerUp = () => {
      const drop = target
      if (active) {
        // The browser follows a drag with a click, which would open a card or a booking.
        window.addEventListener("click", swallowClick, true)
        setTimeout(() => window.removeEventListener("click", swallowClick, true))
      }
      finish()
      if (!active || !drop) return
      if (drop.column === from && drop.start === a.start) return
      if (drop.problem) toast.error("Appointment not moved", { description: drop.problem })
      else onMove(a, slotOf(drop))
    }
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return
      ev.stopPropagation()
      finish()
    }
    window.addEventListener("pointermove", onPointerMove)
    window.addEventListener("pointerup", onPointerUp)
    window.addEventListener("pointercancel", finish)
    window.addEventListener("keydown", onKeyDown, true)
    stop.current = finish
  }

  return { drag, startDrag }
}

/** Where a dragged appointment will land. */
function DropPreview({ a, start, problem, px, color }: { a: Appointment; start: string; problem?: string; px: number; color: string }) {
  const duration = toMinutes(a.end) - toMinutes(a.start)
  return (
    <div
      className={cn("pointer-events-none absolute inset-x-0.5 z-20 overflow-hidden rounded-[3px] border-2 border-dashed px-1.5 py-0.5 text-[11px] leading-[1.3] shadow-lg", problem && "border-destructive! text-destructive")}
      style={{ ...tint(color), borderColor: color, top: (toMinutes(start) - START) * px, minHeight: duration * px }}
    >
      <p className="font-semibold tabular-nums">
        {formatTime(start)} – {formatTime(addMinutes(start, duration))}
      </p>
      <p className={cn(!problem && "truncate")}>{problem ?? patientName(a.patientId)}</p>
    </div>
  )
}

function BlockChip({ block, color, onRemove }: { block: CalendarBlock; color: string; onRemove: (id: string) => void }) {
  const who = block.doctorId ? staffName(block.doctorId) : "All doctors"
  return (
    <div className="flex items-center gap-1 rounded-[3px] border-l-4 px-1 py-0.5 text-[10px]" style={tint(color)} title={`${who}: ${block.reason}`}>
      <span className="min-w-0 flex-1 truncate">
        {who}: {block.reason}
      </span>
      <button
        aria-label={`Unblock ${who}`}
        onClick={(e) => {
          e.stopPropagation()
          onRemove(block.id)
        }}
      >
        <X className="size-3" />
      </button>
    </div>
  )
}

function FilterRow({ label, color, count, active, onClick }: { label: string; color?: string; count?: number | string; active: boolean; onClick: () => void }) {
  return (
    <button
      aria-pressed={active}
      onClick={onClick}
      title={label}
      className={cn("flex w-full items-center gap-2 px-4 py-1.5 text-left text-[13px]! text-muted-foreground transition hover:bg-muted", active && "bg-slate-600 text-white hover:bg-slate-600")}
    >
      {color && <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />}
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count !== undefined && <span className="shrink-0 text-xs tabular-nums">{count}</span>}
    </button>
  )
}

export function ScheduleCalendar({
  appointments,
  branchId,
  date,
  onDateChange,
  view,
  onViewChange,
  onEdit,
  onSlotClick,
  onWalkIn,
  doctorId: ownDoctorId,
  billingHref,
  canMove = false,
}: {
  appointments: Appointment[]
  branchId: string
  date: string
  onDateChange: (d: string) => void
  view: CalendarView
  onViewChange: (v: CalendarView) => void
  /** Opens the full appointment view, where its status can be changed. */
  onEdit: (a: Appointment) => void
  onSlotClick?: (slot: CalendarSlot) => void
  onWalkIn?: () => void
  /** Show one doctor's own calendar, without the staff filter or blocking. */
  doctorId?: string
  billingHref?: string
  /** Let staff drag appointments to another time, day, doctor or room. */
  canMove?: boolean
}) {
  const { move, dialog: moveDialog } = useMoveAppointment()
  const { blocks: allBlocks, removeBlock } = useAppointments()
  const [colorMode, setColorMode] = useState<ColorMode>(ownDoctorId ? "category" : "doctor")
  const [resource, setResource] = useState<ResourceMode>("both")
  const { firstDay, slot } = useClinicSettings().calendar
  const { roomList } = useBranch()
  const { staff } = useClinicSetup()
  const [showCancelled, setShowCancelled] = useState(true)
  const [showAgenda, setShowAgenda] = useState(true)
  // null = follow the screen size: open on desktop, closed on small screens.
  const [panel, setPanel] = useState<boolean | null>(null)
  const [staffFilter, setStaffFilter] = useState(ALL)
  const [roomFilter, setRoomFilter] = useState(ALL)
  const [procedureFilter, setProcedureFilter] = useState(ALL)
  const [showCategories, setShowCategories] = useState(!!ownDoctorId)
  const [categorySearch, setCategorySearch] = useState("")
  const [dateOpen, setDateOpen] = useState(false)
  const [selected, setSelected] = useState<{ id: string; anchor: HTMLElement } | null>(null)

  const team = useMemo(() => branchTeam(branchId, staff), [branchId, staff])
  const staffId = ownDoctorId ?? (team.some((s) => s.id === staffFilter) ? staffFilter : ALL)
  const branchRooms = useMemo(() => roomList.filter((r) => r.branchId === branchId), [roomList, branchId])
  const roomId = !ownDoctorId && branchRooms.some((r) => r.id === roomFilter) ? roomFilter : ALL
  const { from, to, label } = periodOf(view, date, firstDay)

  // Everything except the staff filter, so the staff counts stay comparable.
  const base = useMemo(
    () => appointments.filter((a) => (showCancelled || a.status !== "Cancelled") && (procedureFilter === ALL || a.procedureId === procedureFilter) && (roomId === ALL || a.roomId === roomId)),
    [appointments, showCancelled, procedureFilter, roomId]
  )
  const visible = useMemo(() => (staffId === ALL ? base : base.filter((a) => a.doctorId === staffId || a.therapistId === staffId)), [base, staffId])
  const inPeriod = useMemo(() => base.filter((a) => a.date >= from && a.date <= to), [base, from, to])
  const blocks = useMemo(
    () => allBlocks.filter((b) => b.branchId === branchId && (staffId === ALL || !b.doctorId || b.doctorId === staffId)),
    [allBlocks, branchId, staffId]
  )
  const overlapIds = useMemo(() => {
    const byDate = new Map<string, Appointment[]>()
    for (const a of appointments) byDate.set(a.date, [...(byDate.get(a.date) ?? []), a])
    return new Set(appointments.filter((a) => byDate.get(a.date)!.some((b) => clashes(a, b))).map((a) => a.id))
  }, [appointments])

  const staffColor = (id?: string) => team.find((s) => s.id === id)?.color ?? "#64748b"
  const colorOf = (a: Appointment) =>
    colorMode === "status" ? STATUS_COLORS[a.status] : colorMode === "category" ? categoryColor(categoryOf(a.procedureId)) : staffColor(a.doctorId)

  const columns = useMemo<CalendarColumn[]>(() => {
    if (view === "week") {
      return Array.from({ length: 7 }, (_, i) => {
        const d = addDays(from, i)
        return {
          key: d,
          title: `${weekday(d)} ${formatDateShort(d)}`.toUpperCase(),
          date: d,
          items: visible.filter((a) => a.date === d),
          blocks: blocks.filter((b) => b.date === d),
          highlight: d === TODAY,
          doctorId: staffId !== ALL && team.some((s) => s.id === staffId && s.role === "doctor") ? staffId : undefined,
          therapistId: team.some((s) => s.id === staffId && s.role === "therapist") ? staffId : undefined,
          roomId: roomId === ALL ? undefined : roomId,
        }
      })
    }
    const items = visible.filter((a) => a.date === date)
    const dayBlocks = blocks.filter((b) => b.date === date)
    // A room picked in the side panel gets the day to itself.
    if (!ownDoctorId && staffId === ALL && (resource === "room" || roomId !== ALL)) {
      return branchRooms
        .filter((r) => roomId === ALL || r.id === roomId)
        .map((r) => ({
          key: r.id,
          title: r.name,
          subtitle: r.status === "Maintenance" ? "Under maintenance" : r.type,
          date,
          items: items.filter((a) => a.roomId === r.id),
          blocks: dayBlocks.filter((b) => !b.doctorId),
          highlight: false,
          roomId: r.id,
        }))
    }
    return team
      .filter((s) => (staffId === ALL ? resource === "both" || s.role === resource : s.id === staffId))
      .map((s) => ({
        key: s.id,
        title: s.name,
        subtitle: s.speciality,
        date,
        items: items.filter((a) => (s.role === "doctor" ? a.doctorId : a.therapistId) === s.id),
        blocks: dayBlocks.filter((b) => !b.doctorId || b.doctorId === s.id),
        highlight: false,
        doctorId: s.role === "doctor" ? s.id : undefined,
        therapistId: s.role === "therapist" ? s.id : undefined,
      }))
  }, [view, date, from, visible, blocks, resource, ownDoctorId, branchRooms, roomId, team, staffId])

  const go = (dir: 1 | -1) => onDateChange(view === "month" ? dayjs(date).add(dir, "month").format("YYYY-MM-DD") : addDays(date, dir * (view === "week" ? 7 : 1)))
  const togglePanel = () => setPanel((p) => !(p ?? window.matchMedia("(min-width: 1024px)").matches))
  const select: SelectHandler = (a, anchor) => setSelected({ id: a.id, anchor })
  const matchingProcedures = procedures.filter((p) => p.active && p.name.toLowerCase().includes(categorySearch.trim().toLowerCase()))

  return (
    <div className="overflow-hidden rounded-xl border bg-card text-sm shadow-xs">
      <div className="flex flex-wrap items-center gap-2 border-b bg-muted/50 px-3 py-2.5">
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon-sm" aria-label={`Previous ${view}`} onClick={() => go(-1)}>
            <ChevronLeft />
          </Button>
          <Popover open={dateOpen} onOpenChange={setDateOpen}>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="sm" className="min-w-36 font-semibold" title="Jump to a date">
                {label}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto">
              <DatePicker
                defaultDate={date}
                value={date}
                onChange={(d) => {
                  if (!d) return
                  onDateChange(dayjs(d).format("YYYY-MM-DD"))
                  setDateOpen(false)
                }}
              />
            </PopoverContent>
          </Popover>
          <Button variant="ghost" size="icon-sm" aria-label={`Next ${view}`} onClick={() => go(1)}>
            <ChevronRight />
          </Button>
        </div>
        <span className="hidden print:inline">{branchName(branchId)}</span>
        <div className="flex flex-wrap items-center gap-2 sm:ml-auto print:hidden">
          <Button variant="outline" size="sm" onClick={() => onDateChange(TODAY)}>
            Today
          </Button>
          <div className="flex overflow-hidden rounded-md border bg-card" role="group" aria-label="Calendar view">
            {(["day", "week", "month"] as const).map((v) => (
              <button
                key={v}
                aria-pressed={view === v}
                onClick={() => onViewChange(v)}
                className={cn("h-7 border-r px-4 text-[13px]! text-muted-foreground capitalize! last:border-r-0 hover:bg-muted", view === v && "bg-slate-600 text-white hover:bg-slate-600")}
              >
                {v}
              </button>
            ))}
          </div>
          <Button variant="outline" size="icon-sm" aria-label="Print calendar" onClick={() => window.print()}>
            <Printer />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                Settings <ChevronDown />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              <DropdownMenuLabel>Colour by</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={colorMode} onValueChange={(v) => setColorMode(v as ColorMode)}>
                <DropdownMenuRadioItem value="doctor">Doctor</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="category">Category</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="status">Status</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
              {!ownDoctorId && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>Day view columns</DropdownMenuLabel>
                  <DropdownMenuRadioGroup value={resource} onValueChange={(v) => setResource(v as ResourceMode)}>
                    <DropdownMenuRadioItem value="both">Doctors & therapists</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="doctor">Doctors only</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="therapist">Therapists only</DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="room">Rooms & OT</DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Week starts on</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={firstDay} onValueChange={(v) => saveCalendar({ firstDay: v as CalendarSettings["firstDay"] })}>
                <DropdownMenuRadioItem value="monday">Monday</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="today">Today</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuLabel>Time slots</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={String(slot)} onValueChange={(v) => saveCalendar({ slot: Number(v) })}>
                <DropdownMenuRadioItem value="15">15 minutes</DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="30">30 minutes</DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem checked={showCancelled} onCheckedChange={setShowCancelled}>
                Show cancelled
              </DropdownMenuCheckboxItem>
              <DropdownMenuCheckboxItem checked={showAgenda} onCheckedChange={setShowAgenda}>
                Show day schedule
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {onWalkIn && (
            <Button variant="outline" size="sm" className="border-amber-500 text-amber-700 hover:bg-amber-500/10 hover:text-amber-800 dark:text-amber-300" onClick={onWalkIn}>
              Add Walk-in Appointment
            </Button>
          )}
        </div>
      </div>

      <div className={cn("flex flex-col lg:min-h-[34rem] lg:flex-row print:h-auto", !ownDoctorId ? "lg:h-[calc(100dvh-11rem)]" : "lg:h-[calc(100dvh-18rem)]")}>
        <aside
          aria-label="Calendar filters"
          className={cn("w-full shrink-0 flex-col border-r bg-muted/40 overflow-y-auto max-lg:max-h-96 max-lg:border-b lg:w-52 print:hidden", panel === null ? "hidden lg:flex" : panel ? "flex" : "hidden")}
        >
          {!ownDoctorId && (
            <>
              <BlockCalendarDialog branchId={branchId} defaultDate={date} />
              <p className="shrink-0 px-4 pt-3 pb-2 text-xs font-medium">DOCTORS & THERAPISTS</p>
              <div className="shrink-0 border-b pb-2">
                <FilterRow label="All staff" count={inPeriod.length} active={staffId === ALL} onClick={() => setStaffFilter(ALL)} />
                {team.map((s) => (
                  <FilterRow
                    key={s.id}
                    label={s.name}
                    color={s.color}
                    count={inPeriod.filter((a) => a.doctorId === s.id || a.therapistId === s.id).length}
                    active={staffId === s.id}
                    onClick={() => setStaffFilter(s.id)}
                  />
                ))}
              </div>
              <div className="flex shrink-0 items-center justify-between px-4 pt-3 pb-2 text-xs font-medium">
                <p>ROOMS & OT</p>
                {roomId === ALL ? (
                  <span className="font-normal text-muted-foreground">Right now</span>
                ) : (
                  <button className="text-xs! text-info hover:underline" onClick={() => setRoomFilter(ALL)}>
                    Show all
                  </button>
                )}
              </div>
              <div className="shrink-0 border-b pb-2">
                {branchRooms.map((r) => {
                  const now = roomStatusNow(r, appointments)
                  return (
                    <FilterRow
                      key={r.id}
                      label={r.name}
                      color={ROOM_STATE_COLORS[now.state]}
                      count={now.label}
                      active={roomId === r.id}
                      onClick={() => setRoomFilter(roomId === r.id ? ALL : r.id)}
                    />
                  )
                })}
              </div>
            </>
          )}
          <button
            aria-expanded={showCategories}
            onClick={() => setShowCategories((v) => !v)}
            className="flex shrink-0 items-center justify-between px-4 py-3 text-xs! font-medium! hover:bg-muted"
          >
            CATEGORIES <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", showCategories && "rotate-180")} />
          </button>
          {showCategories ? (
            <div className="shrink-0 pb-2">
              <div className="relative px-3 pb-2">
                <Search className="pointer-events-none absolute top-2 left-5.5 size-4 text-muted-foreground" />
                <Input value={categorySearch} onChange={(e) => setCategorySearch(e.target.value)} placeholder="Search category" aria-label="Search category" className="h-8 bg-card pl-8" />
              </div>
              <FilterRow label="All appointments" active={procedureFilter === ALL} onClick={() => setProcedureFilter(ALL)} />
              {matchingProcedures.map((p) => (
                <FilterRow
                  key={p.id}
                  label={p.name}
                  color={categoryColor(categoryOf(p.id))}
                  active={procedureFilter === p.id}
                  onClick={() => setProcedureFilter(p.id)}
                />
              ))}
              {!matchingProcedures.length && <p className="px-4 py-2 text-xs text-muted-foreground">No matching category.</p>}
            </div>
          ) : (
            // Keep an active filter visible, so a short calendar is never a mystery.
            procedureFilter !== ALL && (
              <div className="shrink-0 pb-2">
                <FilterRow label={getProcedure(procedureFilter)?.name ?? ""} color={categoryColor(categoryOf(procedureFilter))} count="Clear" active onClick={() => setProcedureFilter(ALL)} />
              </div>
            )
          )}
        </aside>

        <div className="min-h-0 min-w-0 flex-1 max-lg:h-[70vh] max-lg:flex-none print:h-auto">
          {view === "month" ? (
            <MonthGrid
              date={date}
              appointments={visible}
              colorOf={colorOf}
              onSelect={select}
              onOpenDay={(d) => {
                onDateChange(d)
                onViewChange("day")
              }}
            />
          ) : (
            <TimeGrid
              columns={columns}
              weekly={view === "week"}
              slot={slot}
              colorOf={colorOf}
              staffColor={staffColor}
              overlapIds={overlapIds}
              selectedId={selected?.id}
              onSelect={select}
              onSlotClick={onSlotClick}
              onMove={canMove ? move : undefined}
              onRemoveBlock={removeBlock}
              panelOpen={panel}
              onTogglePanel={togglePanel}
            />
          )}
        </div>

        {showAgenda && (
          <aside aria-label="Day schedule" className="shrink-0 border-l max-xl:hidden xl:w-60 print:hidden">
            <ScheduleAgenda appointments={appointments} onSelect={select} />
          </aside>
        )}
      </div>

      {colorMode !== "doctor" && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-t px-3 py-2 text-xs text-muted-foreground">
          {Object.entries(colorMode === "status" ? STATUS_COLORS : categoryColors()).map(([name, color]) => (
            <span key={name} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full" style={{ backgroundColor: color }} />
              {name}
            </span>
          ))}
        </div>
      )}

      {moveDialog}
      <AppointmentPopover
        appointment={selected ? appointments.find((a) => a.id === selected.id) : undefined}
        anchor={selected?.anchor ?? null}
        overlapping={!!selected && overlapIds.has(selected.id)}
        onClose={() => setSelected(null)}
        onEdit={onEdit}
        billingHref={billingHref}
      />
    </div>
  )
}

function MonthGrid({
  date,
  appointments,
  colorOf,
  onSelect,
  onOpenDay,
}: {
  date: string
  appointments: Appointment[]
  colorOf: (a: Appointment) => string
  onSelect: SelectHandler
  onOpenDay: (date: string) => void
}) {
  const cells = useMemo(() => {
    const gridStart = weekStart(`${date.slice(0, 8)}01`)
    return Array.from({ length: 42 }, (_, i) => {
      const d = addDays(gridStart, i)
      return { date: d, inMonth: d.slice(0, 7) === date.slice(0, 7), items: appointments.filter((a) => a.date === d).sort((a, b) => a.start.localeCompare(b.start)) }
    })
  }, [appointments, date])

  return (
    <div className="h-full overflow-auto print:h-auto">
      <div className="flex min-h-full min-w-[40rem] flex-col">
        <div className="sticky top-0 z-10 grid h-12 shrink-0 grid-cols-7 items-center border-b bg-card text-center text-xs text-muted-foreground">
          {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>
        <div className="grid flex-1 auto-rows-fr grid-cols-7">
          {cells.map((c) => (
            <div key={c.date} className={cn("min-h-28 min-w-0 border-r border-b p-1 [&:nth-child(7n)]:border-r-0", !c.inMonth && "bg-muted/40 opacity-60", c.date === TODAY && "bg-amber-500/10")}>
              <button
                aria-label={`Open ${formatDate(c.date)}, ${c.items.length} appointments`}
                onClick={() => onOpenDay(c.date)}
                className="flex w-full items-center justify-between rounded px-1 py-0.5 text-xs! hover:bg-muted"
              >
                <span className={cn("font-medium", c.date === TODAY && "rounded bg-slate-600 px-1.5 text-white")}>{Number(c.date.slice(8))}</span>
                {c.items.length > 0 && <span className="text-[10px] text-muted-foreground">{c.items.length}</span>}
              </button>
              <div className="mt-0.5 space-y-0.5">
                {c.items.slice(0, 3).map((a) => (
                  <button
                    key={a.id}
                    onClick={(e) => onSelect(a, e.currentTarget)}
                    className={cn("block w-full truncate rounded-[3px] border-l-4 px-1 text-left text-[10px]! leading-4!", INACTIVE.includes(a.status) && "line-through opacity-50")}
                    style={tint(colorOf(a))}
                  >
                    {formatTime(a.start)} {patientName(a.patientId)}
                  </button>
                ))}
                {c.items.length > 3 && (
                  <button onClick={() => onOpenDay(c.date)} className="px-1 text-[10px]! text-muted-foreground hover:underline">
                    +{c.items.length - 3} more
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
