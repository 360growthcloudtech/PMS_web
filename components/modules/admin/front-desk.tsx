"use client"

import { useMemo, useState } from "react"
import { CalendarDays, CheckCheck, Clock, DoorOpen, Footprints, ListOrdered, QrCode, Receipt, ScanLine, Search, UserPlus, Users, Wallet, type LucideIcon } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { AppointmentSheet } from "@/components/appointment-sheet"
import { BookAppointmentDialog } from "@/components/book-appointment-dialog"
import { useBranch } from "@/components/branch-context"
import { InvoicePreview } from "@/components/invoice-preview"
import { Nothing } from "@/components/modules/admin/dashboard-tiles"
import { CallsPane, DeskButton, DoctorsPane, DuesPane, FOCUS, MoneyPane, NotesPane, type OpenSlot, RoomsPane } from "@/components/modules/admin/front-desk-tiles"
import { BillDialog, CollectDialog } from "@/components/modules/shared/bill-dialog"
import { PatientAvatar } from "@/components/patient-avatar"
import { RegisterPatientDialog } from "@/components/register-patient-dialog"
import { SelfRegistrationDialog } from "@/components/self-registration-dialog"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { useClinicRecords, withSavedConsents, withSessionsUsed } from "@/components/use-clinic-records"
import { usePatients } from "@/components/use-patients"
import { Pane } from "@/components/workbench"
import { branchName, consents, getRoom, inBranch, isSeveral, NOW_TIME, oneBranchOf, packages, patientPackages, procedureName, staffName, TODAY } from "@/lib/data"
import { toMinutes } from "@/lib/data/seed"
import { formatINRCompact, formatTime } from "@/lib/format"
import type { Appointment, Invoice, Patient } from "@/lib/types"
import { cn } from "@/lib/utils"

/** Where a visit is on its way through the desk, in the order the desk should deal with them. */
type Step = "waiting" | "pay" | "room" | "expected" | "done" | "missed"
const STEPS: Step[] = ["waiting", "pay", "room", "expected", "done", "missed"]

interface Entry {
  visit: Appointment
  patient: Patient
  token: string
  step: Step
  bill?: Invoice
  /** Minutes: waited so far, late, or over time. Negative when there is time left. */
  minutes: number
  consent: boolean
  /** Package sessions left for this treatment. */
  sessions?: number
}

const NOW = toMinutes(NOW_TIME)
const span = (minutes: number) => (minutes >= 60 ? `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}` : `${minutes} min`)
/** Longer than this in the waiting room is shown in red. */
const LONG_WAIT = 15

function stepOf(a: Appointment, bill?: Invoice): Step {
  if (a.status === "Cancelled" || a.status === "No Show") return "missed"
  if (a.status === "Arrived" || a.status === "Waiting") return "waiting"
  if (a.status === "In Session") return "room"
  if (a.status === "Completed") return bill && bill.paid >= bill.total ? "done" : "pay"
  return "expected"
}

function minutesOf(a: Appointment, step: Step) {
  if (step === "waiting") return Math.max(0, NOW - toMinutes(a.arrivedAt ?? NOW_TIME))
  if (step === "room") return NOW - toMinutes(a.end)
  return NOW - toMinutes(a.start)
}

/** Today's visits with everything the desk needs to know about each. */
function useQueue() {
  const { branch } = useBranch()
  const { appointments } = useAppointments()
  const { invoices, sessionsUsed, consents: signed } = useClinicRecords()
  const patients = usePatients()
  return useMemo(() => {
    const visits = inBranch(appointments, branch).filter((a) => a.date === TODAY)
    const bills = inBranch(invoices, branch).filter((i) => i.date === TODAY)
    const billOf = new Map(invoices.filter((i) => i.appointmentId).map((i) => [i.appointmentId, i]))
    const people = new Map(patients.map((p) => [p.id, p]))
    const unsigned = new Set(withSavedConsents(consents, signed).flatMap((c) => (c.status === "Pending" ? [`${c.patientId}:${c.procedureId}`] : [])))
    const running = withSessionsUsed(packages, sessionsUsed).filter((p) => p.usedSessions < p.totalSessions && p.validTill >= TODAY)

    // Tokens follow the day's plan; whoever is added during the day goes to the end, so a token never changes.
    const added = (a: Appointment) => Number(a.id.startsWith("AP-NEW-"))
    const taken = new Map<string, number>()
    const entries = visits
      .toSorted((a, b) => added(a) - added(b) || (added(a) ? 0 : a.start.localeCompare(b.start)))
      .flatMap((visit): Entry[] => {
        const patient = people.get(visit.patientId)
        const number = (taken.get(visit.branchId) ?? 100) + 1
        taken.set(visit.branchId, number)
        if (!patient) return []
        const bill = billOf.get(visit.id)
        const step = stepOf(visit, bill)
        const open = step !== "done" && step !== "missed"
        const pack = running.find((p) => p.patientId === patient.id && p.procedureId === visit.procedureId)
        return [{ visit, patient, bill, step, token: `T-${number}`, minutes: minutesOf(visit, step), consent: open && step !== "pay" && unsigned.has(`${patient.id}:${visit.procedureId}`), sessions: open && !bill && pack ? pack.totalSessions - pack.usedSessions : undefined }]
      })
      .sort((a, b) => STEPS.indexOf(a.step) - STEPS.indexOf(b.step) || (a.step === "waiting" ? b.minutes - a.minutes : 0) || a.visit.start.localeCompare(b.visit.start))
    return { entries, visits, bills }
  }, [appointments, branch, invoices, sessionsUsed, signed, patients])
}

const LOOKS = {
  blue: "from-primary/10 [--tone:var(--primary)]",
  sky: "from-sky-500/10 [--tone:var(--color-sky-600)]",
  amber: "from-amber-500/15 [--tone:var(--color-amber-600)]",
  violet: "from-violet-500/10 [--tone:var(--color-violet-600)]",
  rose: "from-rose-500/10 [--tone:var(--color-rose-600)]",
  emerald: "from-emerald-500/10 [--tone:var(--color-emerald-600)]",
}

/** A number of the day. With `onClick` it also filters the queue. */
function DeskStat({ icon: Icon, look, label, value, hint, alert, on, onClick }: { icon: LucideIcon; look: keyof typeof LOOKS; label: string; value: React.ReactNode; hint: string; alert?: boolean; on?: boolean; onClick?: () => void }) {
  const body = (
    <>
      <span className="flex items-center gap-2">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-(--tone)/15 text-(--tone)">
          <Icon className="size-[18px]" aria-hidden />
        </span>
        <span className="truncate text-sm font-medium">{label}</span>
      </span>
      <span className="block truncate text-2xl leading-9 font-semibold sm:text-3xl">{value}</span>
      <span className={cn("block truncate text-xs text-muted-foreground", alert && "font-medium text-rose-700 dark:text-rose-400")}>{hint}</span>
    </>
  )
  const card = cn("min-w-0 rounded-2xl border bg-card bg-linear-to-br to-transparent to-60% p-3 text-left shadow-xs", LOOKS[look])
  if (!onClick) return <div className={card}>{body}</div>
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn(card, "transition-all hover:-translate-y-0.5 hover:border-(--tone)/50 hover:shadow-md", FOCUS, on && "border-(--tone) ring-1 ring-(--tone) ring-inset")}>
      {body}
    </button>
  )
}

function Chip({ className, children, title }: { className: string; children: React.ReactNode; title?: string }) {
  return (
    <span title={title} className={cn("inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] font-medium whitespace-nowrap", className)}>
      {children}
    </span>
  )
}

function When({ entry: { visit, step, minutes } }: { entry: Entry }) {
  const red = "font-medium text-rose-700 dark:text-rose-400"
  const [text, urgent] =
    step === "waiting"
      ? [minutes ? `Waiting ${span(minutes)}` : "Just arrived", minutes >= LONG_WAIT]
      : step === "room"
        ? minutes > 0
          ? [`${span(minutes)} over time`, true]
          : [`In till ${formatTime(visit.end)}`, false]
        : step === "expected"
          ? minutes > 0
            ? [`${span(minutes)} late`, true]
            : [minutes ? `In ${span(-minutes)}` : "Due now", false]
          : [step === "missed" ? visit.status : step === "done" ? "Paid" : "Visit done", false]
  return (
    <span className="block w-26 shrink-0 leading-tight">
      <span className="block text-sm font-medium tabular-nums">{formatTime(visit.start)}</span>
      <span className={cn("block truncate text-xs text-muted-foreground", urgent && red)}>{text}</span>
    </span>
  )
}

/** Scanners type the code and press Enter, so one text field serves both a scanner and a person. */
function CodeCheckIn({ entries, onCheckIn, children }: { entries: Entry[]; onCheckIn: (e: Entry) => void; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState("")
  const [problem, setProblem] = useState("")
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o)
        setCode("")
        setProblem("")
      }}
    >
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Check in by code</DialogTitle>
          <DialogDescription>Scan the patient&apos;s code, or type their UHID, phone number or token.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault()
            const text = code.trim().toLowerCase()
            const digits = text.replace(/\D/g, "")
            const matches = entries.filter((x) => x.patient.uhid.toLowerCase() === text || x.token.toLowerCase() === text || (digits.length >= 10 && x.patient.phone.replace(/\D/g, "").endsWith(digits.slice(-10))))
            const due = matches.filter((x) => x.step === "expected")
            if (!matches.length) return setProblem("No visit today for this code")
            if (!due.length) return setProblem(`${matches[0].patient.name} is already checked in, or the visit was cancelled`)
            if (new Set(due.map((x) => x.patient.id)).size > 1) return setProblem("More than one patient matches. Use the UHID.")
            onCheckIn(due[0])
            setCode("")
            setProblem("")
          }}
        >
          <Input
            autoFocus
            aria-label="Code"
            placeholder="SFDMUM010421"
            value={code}
            onChange={(e) => {
              setCode(e.target.value)
              setProblem("")
            }}
          />
          {problem && (
            <p role="alert" className="text-sm text-destructive">
              {problem}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={!code.trim()}>
            Check in
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}

type Filter = Step | "all"
type Money = { kind: "bill"; entry: Entry } | { kind: "collect" | "preview"; id: string }

export function FrontDeskDashboard({ base }: { base: string }) {
  const { branch } = useBranch()
  const { appointments, updateStatus } = useAppointments()
  const { invoices, records, sessionsUsed } = useClinicRecords()
  const { entries, visits, bills } = useQueue()
  const several = isSeveral(branch)

  const [filter, setFilter] = useState<Filter>("all")
  const [query, setQuery] = useState("")
  const [openId, setOpenId] = useState("")
  const [slot, setSlot] = useState<OpenSlot | null>(null)
  const [money, setMoney] = useState<Money | null>(null)

  const q = query.trim().toLowerCase()
  const digits = q.replace(/\D/g, "")
  const shown = entries.filter(
    ({ step, token, patient, visit }) =>
      (filter === "all" || step === filter) &&
      (!q || [token, patient.name, patient.uhid, procedureName(visit.procedureId), staffName(visit.doctorId)].some((t) => t.toLowerCase().includes(q)) || (digits.length > 3 && patient.phone.replace(/\D/g, "").includes(digits)))
  )

  const of = (step: Step) => entries.filter((e) => e.step === step)
  const [waiting, pay, room, expected, done, missed] = STEPS.map(of)
  const late = expected.filter((e) => e.minutes > 0).length
  const wait = waiting.length ? Math.round(waiting.reduce((n, e) => n + e.minutes, 0) / waiting.length) : 0
  const over = room.filter((e) => e.minutes > 0).length
  const unbilled = pay.filter((e) => !e.bill).length
  const collected = bills.reduce((n, b) => n + b.paid, 0)
  const pick = (f: Filter) => ({ on: filter === f, onClick: () => setFilter(filter === f ? "all" : f) })

  const checkIn = ({ visit, patient, token }: Entry) => {
    updateStatus(visit.id, "Waiting")
    toast.success(`${patient.name} checked in`, { description: `Token ${token} · ${staffName(visit.doctorId)}` })
  }
  const busyWith = (doctorId: string) => room.find((e) => e.visit.doctorId === doctorId)?.patient.name
  const moneyBill = money && money.kind !== "bill" ? invoices.find((i) => i.id === money.id) : undefined

  const action = (e: Entry) => {
    const { visit, patient, step, bill } = e
    if (step === "expected")
      return (
        <DeskButton variant="outline" onClick={() => checkIn(e)}>
          Check in
        </DeskButton>
      )
    if (step === "waiting") {
      const busy = busyWith(visit.doctorId)
      return (
        <DeskButton
          variant={busy ? "outline" : "default"}
          title={busy ? `${staffName(visit.doctorId)} is with ${busy}` : undefined}
          onClick={() => {
            updateStatus(visit.id, "In Session")
            toast.success(`${patient.name} sent to ${getRoom(visit.roomId)?.name ?? "the room"}`)
          }}
        >
          Send in
        </DeskButton>
      )
    }
    if (step === "room")
      return (
        <DeskButton
          variant="secondary"
          onClick={() => {
            updateStatus(visit.id, "Completed")
            toast.success(`${patient.name}'s visit is done`, { description: bill ? undefined : "Make the bill before they leave" })
          }}
        >
          Finish
        </DeskButton>
      )
    if (step === "pay")
      return (
        <DeskButton className="tabular-nums" onClick={() => setMoney(bill ? { kind: "collect", id: bill.id } : { kind: "bill", entry: e })}>
          {bill ? `Collect ${formatINRCompact(bill.total - bill.paid)}` : "Make bill"}
        </DeskButton>
      )
    if (step === "done" && bill)
      return (
        <DeskButton variant="ghost" onClick={() => setMoney({ kind: "preview", id: bill.id })}>
          <Receipt /> Bill
        </DeskButton>
      )
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <h1 className="sr-only">Reception desk</h1>
      <div className="z-10 -my-2 flex flex-wrap items-center gap-2 rounded-b-2xl bg-background py-2 md:sticky md:top-14">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search today's queue" placeholder="Name, phone, UHID or token…" className="h-8 pl-8" />
        </div>
        <p className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground max-xl:hidden">As of {formatTime(NOW_TIME)}</p>
        <SelfRegistrationDialog>
          <DeskButton variant="outline">
            <QrCode /> Registration QR
          </DeskButton>
        </SelfRegistrationDialog>
        <CodeCheckIn entries={entries} onCheckIn={checkIn}>
          <DeskButton variant="outline">
            <ScanLine /> Check in by code
          </DeskButton>
        </CodeCheckIn>
        <RegisterPatientDialog defaultBranch={branch} base={base}>
          <DeskButton variant="outline">
            <UserPlus /> Register patient
          </DeskButton>
        </RegisterPatientDialog>
        <BookAppointmentDialog
          key={`walk-in-${branch}`}
          walkIn
          branchId={oneBranchOf(branch)}
          trigger={
            <DeskButton variant="outline">
              <Footprints /> Walk-in
            </DeskButton>
          }
        />
        <BookAppointmentDialog
          key={`book-${branch}`}
          branchId={oneBranchOf(branch)}
          trigger={
            <DeskButton>
              <CalendarDays /> New appointment
            </DeskButton>
          }
        />
      </div>

      <div role="group" aria-label="Today in numbers" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <DeskStat icon={Users} look="blue" label="Visits today" value={entries.length - missed.length} hint={`${done.length + pay.length} finished · ${missed.length} missed`} {...pick("all")} />
        <DeskStat icon={CalendarDays} look="sky" label="Still to come" value={expected.length} hint={late ? `${late} late` : "Nobody is late"} alert={late > 0} {...pick("expected")} />
        <DeskStat icon={Clock} look="amber" label="Waiting" value={waiting.length} hint={waiting.length ? waiting[0].minutes ? `Longest ${span(waiting[0].minutes)}, average ${span(wait)}` : "All just arrived" : "Nobody is waiting"} alert={!!waiting.length && waiting[0].minutes >= LONG_WAIT} {...pick("waiting")} />
        <DeskStat icon={DoorOpen} look="violet" label="In the room" value={room.length} hint={over ? `${over} over time` : "All on time"} alert={over > 0} {...pick("room")} />
        <DeskStat icon={Receipt} look="rose" label="Bill to settle" value={pay.length} hint={pay.length ? `${unbilled} to make · ${pay.length - unbilled} unpaid` : "All bills are paid"} {...pick("pay")} />
        <DeskStat icon={Wallet} look="emerald" label="Collected" value={formatINRCompact(collected)} hint={`On ${bills.length} bills made today`} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-4 xl:col-span-8">
          <Pane
            icon={ListOrdered}
            title="Patient queue"
            note={`${shown.length} shown, most urgent first`}
            className="max-h-[80dvh] shrink-0 xl:h-[600px] xl:max-h-none"
            bodyClassName="p-2"
            actions={
              (filter === "done" || filter === "missed" || filter === "all") && (
                <div role="group" aria-label="More filters" className="flex gap-1">
                  {(["done", "missed"] as const).map((f) => (
                    <DeskButton key={f} variant={filter === f ? "default" : "ghost"} aria-pressed={filter === f} onClick={() => setFilter(filter === f ? "all" : f)}>
                      {f === "done" ? `Done ${done.length}` : `Missed ${missed.length}`}
                    </DeskButton>
                  ))}
                </div>
              )
            }
          >
            <ul className="space-y-0.5">
              {shown.map((e) => {
                const { visit, patient, token, step, consent, sessions } = e
                return (
                  <li key={visit.id} className={cn("flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl px-2 py-1.5 transition-colors hover:bg-muted", step === "waiting" && "bg-amber-500/8", step === "room" && "bg-violet-500/8", step === "pay" && "bg-rose-500/8", (step === "done" || step === "missed") && "opacity-65")}>
                    <button type="button" aria-label={`${patient.name}, details`} onClick={() => setOpenId(visit.id)} className={cn("flex min-w-0 flex-1 basis-64 items-center gap-3 rounded-lg text-left", FOCUS)}>
                      <span className="w-12 shrink-0 text-xs font-semibold text-muted-foreground tabular-nums max-sm:hidden">{token}</span>
                      <When entry={e} />
                      <PatientAvatar patient={patient} className="size-9" />
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="flex items-center gap-x-1.5 gap-y-0.5 max-sm:flex-wrap">
                          <span className="truncate text-sm font-medium max-sm:w-full">{patient.name}</span>
                          {consent && <Chip className="bg-rose-500/10 text-rose-700 dark:text-rose-300">Sign consent</Chip>}
                          {step === "expected" && visit.status === "Booked" && <Chip className="bg-amber-500/15 text-amber-700 dark:text-amber-300">Not confirmed</Chip>}
                          {sessions !== undefined && (
                            <Chip title="Sessions left in the package for this treatment" className="bg-teal-500/10 text-teal-700 dark:text-teal-300">
                              Package, {sessions} left
                            </Chip>
                          )}
                          {patient.visits === 0 && step !== "missed" && <Chip className="bg-sky-500/10 text-sky-700 dark:text-sky-300">First visit</Chip>}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {procedureName(visit.procedureId)} · {patient.phone}
                        </span>
                      </span>
                      <span className="w-36 shrink-0 leading-tight max-lg:hidden">
                        <span className="block truncate text-[13px]">{staffName(visit.doctorId)}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {getRoom(visit.roomId)?.name}
                          {several && ` · ${branchName(visit.branchId)}`}
                        </span>
                      </span>
                    </button>
                    <span className="ml-auto flex min-w-24 shrink-0 justify-end">{action(e)}</span>
                  </li>
                )
              })}
            </ul>
            {!shown.length && (
              <Nothing>
                <span className="flex items-center gap-1.5 py-10">
                  <CheckCheck className="size-4" aria-hidden /> {q ? "Nobody in today's queue matches" : "Nobody here right now"}
                </span>
              </Nothing>
            )}
          </Pane>
          <RoomsPane base={base} onBook={setSlot} onOpen={(a) => setOpenId(a.id)} className="flex-1" />
        </div>
        {/* With few doctors the bills move up, so neither column ends in empty space. */}
        <div className="flex min-w-0 flex-col gap-4 xl:col-span-4">
          <DoctorsPane visits={visits} base={base} onBook={setSlot} className="max-h-[600px] shrink-0" />
          <MoneyPane bills={bills} base={base} onOpen={(b) => setMoney({ kind: "preview", id: b.id })} className="flex-1" />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <DuesPane visits={visits} invoices={invoices} base={base} onCollect={(b) => setMoney({ kind: "collect", id: b.id })} className="h-[400px]" />
        <CallsPane base={base} className="h-[400px]" />
        <NotesPane base={base} className="lg:max-xl:col-span-2 xl:h-[400px]" />
      </div>

      <AppointmentSheet appointment={appointments.find((a) => a.id === openId) ?? null} onOpenChange={(o) => !o && setOpenId("")} patientHref={(id) => `${base}/patients/${id}`} />
      {slot && <BookAppointmentDialog key={`${slot.doctorId}${slot.roomId}${slot.start}`} trigger={null} open onOpenChange={(o) => !o && setSlot(null)} branchId={slot.branchId} initialSlot={slot} />}
      {money?.kind === "bill" && (
        <BillDialog
          patient={money.entry.patient}
          appointment={money.entry.visit}
          extraProcedureIds={records.flatMap((r) => (r.appointmentId === money.entry.visit.id && r.kind === "procedures" ? r.procedureIds : []))}
          packages={withSessionsUsed(patientPackages(money.entry.patient.id), sessionsUsed)}
          onOpenChange={(o) => !o && setMoney(null)}
          onCreated={(invoice) => setMoney({ kind: "preview", id: invoice.id })}
        />
      )}
      {money?.kind === "collect" && moneyBill && <CollectDialog invoice={moneyBill} onOpenChange={(o) => !o && setMoney(null)} />}
      <InvoicePreview invoice={(money?.kind === "preview" && moneyBill) || null} onOpenChange={(o) => !o && setMoney(null)} onCollect={() => moneyBill && setMoney({ kind: "collect", id: moneyBill.id })} />
    </div>
  )
}
