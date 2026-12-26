"use client"

// The cards around the queue on the reception desk.
import Link from "next/link"
import { useMemo, useState } from "react"
import { ArrowUpRight, CalendarPlus, DoorOpen, MessagesSquare, NotebookPen, Phone, PhoneCall, Stethoscope, Wallet } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import type { BookingSlotPrefill } from "@/components/book-appointment-dialog"
import { useBranch } from "@/components/branch-context"
import { useCurrentUser } from "@/components/current-user"
import { PaidBy } from "@/components/modules/admin/dashboard-metrics"
import { Nothing } from "@/components/modules/admin/dashboard-tiles"
import { PatientAvatar } from "@/components/patient-avatar"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { unreadFor, useChat } from "@/components/use-chat"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { saveHandoverNote, useHandoverNote } from "@/components/use-handover-note"
import { Pane } from "@/components/workbench"
import { addDays, branchName, getPatient, getRoom, inBranch, inFilter, isSeveral, NOW_TIME, patientName, procedureName, staffName, TODAY } from "@/lib/data"
import { addMinutes } from "@/lib/data/seed"
import { formatDate, formatINR, formatTime } from "@/lib/format"
import { ROOM_STATE_COLORS, roomStatusNow, type RoomState } from "@/lib/rooms"
import { shiftOn, shortTime } from "@/lib/schedule"
import type { Appointment, Invoice, Staff } from "@/lib/types"
import { cn } from "@/lib/utils"

export const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"

/** The small button of this page, with text as on the main dashboard. */
export function DeskButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  return <Button size="sm" className={cn("text-[13px]!", className)} {...props} />
}

function More({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={cn("flex shrink-0 items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-primary hover:bg-primary/10", FOCUS)}>
      {children} <ArrowUpRight className="size-3.5" aria-hidden />
    </Link>
  )
}

/** A patient with a line under the name and something to do at the end. */
function PatientRow({ patientId, href, note, children }: { patientId: string; href: string; note: React.ReactNode; children?: React.ReactNode }) {
  const patient = getPatient(patientId)
  if (!patient) return null
  return (
    <li className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-muted">
      <PatientAvatar patient={patient} className="size-8" />
      <Link href={href} className={cn("min-w-0 flex-1 rounded-md leading-tight", FOCUS)}>
        <span className="block truncate text-sm font-medium">{patient.name}</span>
        <span className="block truncate text-xs text-muted-foreground">{note}</span>
      </Link>
      {children}
    </li>
  )
}

const QUARTERS = Array.from({ length: 48 }, (_, i) => addMinutes("09:00", i * 15))
const VISIT_MINUTES = 30

export interface OpenSlot extends BookingSlotPrefill {
  branchId: string
}

/** Who is in, who is busy, and when each doctor can next see someone. */
export function DoctorsPane({ visits, base, onBook, className }: { visits: Appointment[]; base: string; onBook: (slot: OpenSlot) => void; className?: string }) {
  const { branch } = useBranch()
  const { staff, leaves } = useClinicSetup()
  const { findConflicts } = useAppointments()

  const rows = useMemo(() => {
    const freeAt = (d: Staff) =>
      QUARTERS.find((t) => t >= NOW_TIME && !Object.values(findConflicts({ branchId: d.branchId, date: TODAY, start: t, end: addMinutes(t, VISIT_MINUTES), roomId: "", doctorId: d.id })).some(Boolean))
    return inBranch(staff, branch)
      .filter((s) => s.role === "doctor" && s.status !== "Inactive")
      .map((d) => {
        const { shift, reason } = shiftOn(d, TODAY, leaves)
        const mine = visits.filter((a) => a.doctorId === d.id)
        return {
          d,
          shift,
          reason,
          free: freeAt(d),
          now: mine.find((a) => a.status === "In Session"),
          waiting: mine.filter((a) => a.status === "Arrived" || a.status === "Waiting").length,
          left: mine.filter((a) => a.status === "Booked" || a.status === "Confirmed").length,
        }
      })
      .map((r) => ({ ...r, stranded: r.shift ? 0 : r.waiting + r.left }))
      // Away with patients booked comes first: somebody has to move those visits.
      .sort((a, b) => b.stranded - a.stranded || Number(!!b.shift) - Number(!!a.shift))
  }, [staff, leaves, branch, visits, findConflicts])

  return (
    <Pane icon={Stethoscope} tone="teal" title="Doctors today" note={`${rows.filter((r) => r.shift).length} of ${rows.length} working. Click a time to book it`} actions={<More href={`${base}/staff`}>All staff</More>} className={className} bodyClassName="p-2">
      <ul>
        {rows.map(({ d, shift, reason, free, now, waiting, left, stranded }) => (
          <li key={d.id} className={cn("flex items-center gap-3 rounded-xl px-2 py-2", stranded ? "bg-rose-500/8" : !shift && !now && "opacity-60")}>
            <span className={cn("size-2.5 shrink-0 rounded-full", now ? "bg-violet-500" : shift ? "bg-emerald-500" : "bg-muted-foreground/40")} aria-hidden />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block truncate text-sm font-medium">{d.name}</span>
              <span className="block truncate text-xs text-muted-foreground">{now ? `With ${patientName(now.patientId)} till ${formatTime(now.end)}` : shift ? (shift.start > NOW_TIME ? `Comes at ${shortTime(shift.start)}` : `Free now, here till ${shortTime(shift.end)}`) : reason}</span>
              <span className={cn("block truncate text-xs text-muted-foreground", stranded && "font-medium text-rose-700 dark:text-rose-400")}>
                {isSeveral(branch) && `${branchName(d.branchId)} · `}
                {stranded ? `${stranded} ${stranded === 1 ? "visit" : "visits"} to move` : `${waiting} waiting · ${left} to come`}
              </span>
            </span>
            {free ? (
              <DeskButton variant="outline" className="shrink-0 tabular-nums" aria-label={`Book ${d.name} at ${formatTime(free)}`} onClick={() => onBook({ branchId: d.branchId, date: TODAY, start: free, doctorId: d.id })}>
                <CalendarPlus /> {formatTime(free)}
              </DeskButton>
            ) : (
              <span className="shrink-0 text-xs text-muted-foreground">{shift ? "Full today" : "Away"}</span>
            )}
          </li>
        ))}
      </ul>
      {!rows.length && <Nothing>No doctors in this branch yet.</Nothing>}
    </Pane>
  )
}

const ROOM_STATES: Record<RoomState, string> = { free: "Free", busy: "In use", cleaning: "Cleaning", maintenance: "Out of use" }

/** Every room now; a free one can be booked, a busy one opens its visit. */
export function RoomsPane({ base, onBook, onOpen, className }: { base: string; onBook: (slot: OpenSlot) => void; onOpen: (a: Appointment) => void; className?: string }) {
  const { branch, roomList, branchList } = useBranch()
  const { appointments } = useAppointments()
  const rooms = useMemo(() => {
    const today = appointments.filter((a) => a.date === TODAY)
    return inBranch(roomList, branch).map((room) => ({ room, now: roomStatusNow(room, today) }))
  }, [roomList, branch, appointments])
  const groups = branchList.map((b) => ({ b, own: rooms.filter((r) => r.room.branchId === b.id) })).filter((g) => g.own.length)
  return (
    <Pane
      icon={DoorOpen}
      tone="sky"
      title="Rooms right now"
      note="Click a free room to book it, or a busy one to see the visit"
      actions={
        <>
          <ul aria-label="Rooms by state" className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {(Object.keys(ROOM_STATES) as RoomState[]).map((s) => (
              <li key={s} className="flex items-center gap-1.5">
                <span className="size-2 rounded-full" style={{ backgroundColor: ROOM_STATE_COLORS[s] }} aria-hidden />
                {ROOM_STATES[s]} <b className="font-semibold text-foreground tabular-nums">{rooms.filter((r) => r.now.state === s).length}</b>
              </li>
            ))}
          </ul>
          <More href={`${base}/appointments`}>Calendar</More>
        </>
      }
      className={className}
      bodyClassName="space-y-3"
    >
      {groups.map(({ b, own }) => (
        <section key={b.id} aria-label={b.name}>
          {groups.length > 1 && <h3 className="mb-1.5 text-xs font-medium text-muted-foreground">{b.name}</h3>}
          <ul className={cn("grid gap-2", groups.length > 1 ? "grid-cols-[repeat(auto-fill,minmax(6.6rem,1fr))]" : "grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))]")}>
            {own.map(({ room, now }) => {
              const visit = now.appointment
              const usable = visit || now.state === "free"
              return (
                <li key={room.id}>
                  <button
                    type="button"
                    disabled={!usable}
                    title={visit ? `${patientName(visit.patientId)} with ${staffName(visit.doctorId)}` : room.equipment}
                    onClick={() => (visit ? onOpen(visit) : onBook({ branchId: b.id, date: TODAY, roomId: room.id }))}
                    className={cn("h-full w-full rounded-xl border px-2.5 py-1.5 text-left leading-tight transition-colors enabled:hover:border-primary/50 disabled:opacity-70", FOCUS, now.state === "busy" && "border-rose-500/30 bg-rose-500/10", now.state === "cleaning" && "border-amber-500/30 bg-amber-500/10")}
                  >
                    <span className="flex items-center gap-1.5">
                      <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: ROOM_STATE_COLORS[now.state] }} aria-hidden />
                      <span className="truncate text-[13px] font-medium">{room.name}</span>
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">{visit ? `${patientName(visit.patientId).split(" ")[0]} · ${now.label}` : ROOM_STATES[now.state]}</span>
                    {groups.length === 1 && <span className="mt-1 block truncate text-xs text-muted-foreground">{visit ? staffName(visit.doctorId) : room.equipment}</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {!groups.length && <Nothing>No rooms added yet.</Nothing>}
    </Pane>
  )
}

/** What the desk has to have in the drawer at the end of the day. */
export function MoneyPane({ bills, base, onOpen, className }: { bills: Invoice[]; base: string; onOpen: (bill: Invoice) => void; className?: string }) {
  const { branch } = useBranch()
  const total = (list: Invoice[]) => list.reduce((n, b) => n + b.paid, 0)
  const billed = bills.reduce((n, b) => n + b.total, 0)
  const collected = total(bills)
  return (
    <Pane icon={Wallet} tone="emerald" title="Today's bills" note={`${bills.length} bills made today`} actions={<More href={`${base}/billing`}>Billing</More>} className={className} bodyClassName="flex flex-col gap-4 p-4">
      <dl className="grid grid-cols-3 gap-3">
        {[
          { label: "Collected", value: collected },
          { label: "Billed", value: billed },
          { label: "Still due", value: billed - collected },
        ].map((s) => (
          <div key={s.label} className="flex min-w-0 flex-col-reverse">
            <dt className="text-xs text-muted-foreground">{s.label}</dt>
            <dd className={cn("truncate text-xl font-semibold", s.label === "Still due" && s.value > 0 && "text-rose-700 dark:text-rose-400")}>{formatINR(s.value)}</dd>
          </div>
        ))}
      </dl>
      <section aria-label="Latest bills">
        <h3 className="mb-1 text-xs font-medium text-muted-foreground">Latest bills</h3>
        <ul className="-mx-2">
          {bills.slice(isSeveral(branch) ? -3 : -5).reverse().map((b) => (
            <li key={b.id}>
              <button type="button" onClick={() => onOpen(b)} className={cn("flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-muted", FOCUS)}>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-sm font-medium">{patientName(b.patientId)}</span>
                  <span className="block truncate text-xs text-muted-foreground">{b.number}</span>
                </span>
                <span className="shrink-0 text-sm font-semibold tabular-nums">{formatINR(b.total)}</span>
              </button>
            </li>
          ))}
        </ul>
        {!bills.length && <p className="text-sm text-muted-foreground">No bills yet.</p>}
      </section>
      <PaidBy modes={(["UPI", "Card", "Cash"] as const).map((mode) => ({ label: mode, value: total(bills.filter((b) => b.mode === mode)) }))} />
    </Pane>
  )
}

/** Earlier and today's unpaid bills of the people who are here today. */
export function DuesPane({ visits, invoices, base, onCollect, className }: { visits: Appointment[]; invoices: Invoice[]; base: string; onCollect: (bill: Invoice) => void; className?: string }) {
  const rows = useMemo(() => {
    const here = new Set(visits.filter((a) => a.status !== "Cancelled" && a.status !== "No Show").map((a) => a.patientId))
    const unpaid = invoices.filter((i) => here.has(i.patientId) && i.paid < i.total).sort((a, b) => a.date.localeCompare(b.date))
    return [...Map.groupBy(unpaid, (i) => i.patientId)].map(([patientId, bills]) => ({ patientId, bills, due: bills.reduce((n, b) => n + b.total - b.paid, 0) })).sort((a, b) => b.due - a.due)
  }, [visits, invoices])
  return (
    <Pane icon={Wallet} tone="rose" title="Collect from today's patients" note={rows.length ? `${formatINR(rows.reduce((n, r) => n + r.due, 0))} due from ${rows.length} people, old bills included` : "Old bills included"} className={className} bodyClassName="p-2">
      <ul>
        {rows.map((r) => (
          <PatientRow key={r.patientId} patientId={r.patientId} href={`${base}/patients/${r.patientId}`} note={`${r.bills.length} unpaid ${r.bills.length === 1 ? "bill" : "bills"}, oldest ${formatDate(r.bills[0].date)}`}>
            <DeskButton variant="outline" className="shrink-0 tabular-nums" title="Opens the oldest unpaid bill" onClick={() => onCollect(r.bills[0])}>
              {formatINR(r.due)}
            </DeskButton>
          </PatientRow>
        ))}
      </ul>
      {!rows.length && <Nothing>Nobody here today owes anything.</Nothing>}
    </Pane>
  )
}

const TOMORROW = addDays(TODAY, 1)

/** Tomorrow's bookings nobody has confirmed yet. */
export function CallsPane({ base, className }: { base: string; className?: string }) {
  const { branch } = useBranch()
  const { appointments, updateStatus } = useAppointments()
  const tomorrow = inBranch(appointments, branch).filter((a) => a.date === TOMORROW && a.status !== "Cancelled")
  const toCall = tomorrow.filter((a) => a.status === "Booked").sort((a, b) => a.start.localeCompare(b.start))
  return (
    <Pane icon={PhoneCall} tone="amber" title="Call to confirm for tomorrow" note={`${tomorrow.length - toCall.length} of ${tomorrow.length} visits confirmed`} className={className} bodyClassName="p-2">
      <ul>
        {toCall.map((a) => {
          const name = patientName(a.patientId)
          return (
            <PatientRow key={a.id} patientId={a.patientId} href={`${base}/patients/${a.patientId}`} note={`${formatTime(a.start)} · ${procedureName(a.procedureId)} · ${getRoom(a.roomId) && isSeveral(branch) ? branchName(a.branchId) : staffName(a.doctorId)}`}>
              <Button size="icon-sm" variant="ghost" asChild>
                <a href={`tel:${getPatient(a.patientId)?.phone.replace(/\s/g, "")}`} aria-label={`Call ${name}`} title={getPatient(a.patientId)?.phone}>
                  <Phone />
                </a>
              </Button>
              <DeskButton
                variant="outline"
                onClick={() => {
                  updateStatus(a.id, "Confirmed")
                  toast.success(`${name} confirmed for tomorrow, ${formatTime(a.start)}`)
                }}
              >
                Confirm
              </DeskButton>
            </PatientRow>
          )
        })}
      </ul>
      {!toCall.length && <Nothing>All of tomorrow&apos;s visits are confirmed.</Nothing>}
    </Pane>
  )
}

/** Unread patient messages, and the note for the next shift. */
export function NotesPane({ base, className }: { base: string; className?: string }) {
  const { branch } = useBranch()
  const user = useCurrentUser()
  const chat = useChat()
  const unread = unreadFor(chat, "clinic").filter((m) => inFilter(getPatient(m.patientId)?.branchId ?? "", branch))
  const note = useHandoverNote()
  const [draft, setDraft] = useState<string | null>(null)
  const chats = [...Map.groupBy(unread, (m) => m.patientId)]
  return (
    <div className={cn("flex min-w-0 flex-col gap-4", className)}>
      <Pane icon={MessagesSquare} tone="violet" title="Unread messages" note={unread.length ? `${unread.length} to answer` : undefined} className="max-h-40 shrink-0" bodyClassName="p-2">
        <ul>
          {chats.map(([patientId, messages]) => (
            <PatientRow key={patientId} patientId={patientId} href={`${base}/patients/${patientId}?tab=chat`} note={messages.at(-1)!.text} />
          ))}
        </ul>
        {!chats.length && <Nothing>No unread messages.</Nothing>}
      </Pane>
      <Pane icon={NotebookPen} title="Note for the next shift" note={note.by && note.at ? `${note.by}, ${new Date(note.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}` : undefined} className="min-h-48 flex-1" bodyClassName="flex flex-col gap-2">
        <Textarea aria-label="Note for the next shift" className="min-h-20 flex-1 resize-none" value={draft ?? note.text} onChange={(e) => setDraft(e.target.value)} />
        <DeskButton
          className="self-end"
          disabled={draft === null || draft === note.text}
          onClick={() => {
            saveHandoverNote((draft ?? "").trim(), user.name)
            setDraft(null)
            toast.success("Note saved on this computer")
          }}
        >
          Save note
        </DeskButton>
      </Pane>
    </div>
  )
}
