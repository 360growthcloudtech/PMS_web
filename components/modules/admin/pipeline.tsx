"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { CalendarClock, CalendarPlus, Check, CreditCard, EllipsisVertical, FileText, Hourglass, MessageCircle, PackageCheck, Phone, PhoneCall, Plus, RefreshCw, Search, Stethoscope, ThumbsDown, UserRoundSearch, type LucideIcon } from "lucide-react"
import { toast } from "sonner"
import { useAppointments } from "@/components/appointment-store"
import { BookAppointmentDialog } from "@/components/book-appointment-dialog"
import { useBranch } from "@/components/branch-context"
import { DateRangeFilter, type DateRangeValue } from "@/components/date-range-filter"
import { Nothing } from "@/components/modules/admin/dashboard-tiles"
import { DeskButton, FOCUS } from "@/components/modules/admin/front-desk-tiles"
import { EnrollDialog, ProposalDialog, type ProposalPrefill, withTax } from "@/components/modules/admin/proposal-dialogs"
import { CollectDialog } from "@/components/modules/shared/bill-dialog"
import { PatientAvatar } from "@/components/patient-avatar"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { useClinicRecords, withSessionsUsed } from "@/components/use-clinic-records"
import { usePatients } from "@/components/use-patients"
import { changeProposal, useProposals } from "@/components/use-proposals"
import { Pane } from "@/components/workbench"
import { addDays, branchName, getPatient, inBranch, isSeveral, packages, procedureName, staffName, TODAY } from "@/lib/data"
import { dayDiff } from "@/lib/data/seed"
import { formatDateShort, formatINR, formatINRCompact, formatNumber, formatPercent } from "@/lib/format"
import { isOpen, itemsText, LOST_REASONS, type OpenStage, type Proposal, type Sale, salesOf, whatsappOffer } from "@/lib/proposals"
import type { PackageItem, Patient } from "@/lib/types"
import { cn } from "@/lib/utils"

type ColumnId = "lead" | OpenStage | "won" | "lost"

const COLUMNS: Record<ColumnId, { title: string; hint: string; icon: LucideIcon; bar: string; icons: string; card: string }> = {
  lead: { title: "To propose", hint: "Consulted, no offer yet", icon: UserRoundSearch, bar: "bg-sky-500", icons: "text-sky-600 dark:text-sky-400", card: "border-l-sky-500" },
  quoted: { title: "Quote sent", hint: "Waiting for an answer", icon: FileText, bar: "bg-primary", icons: "text-primary", card: "border-l-primary" },
  thinking: { title: "Thinking it over", hint: "Spoke, not decided", icon: Hourglass, bar: "bg-amber-500", icons: "text-amber-600 dark:text-amber-400", card: "border-l-amber-500" },
  emi: { title: "Arranging EMI", hint: "Wants to pay monthly", icon: CreditCard, bar: "bg-violet-500", icons: "text-violet-600 dark:text-violet-400", card: "border-l-violet-500" },
  won: { title: "Enrolled", hint: "Bought in these days", icon: PackageCheck, bar: "bg-emerald-500", icons: "text-emerald-600 dark:text-emerald-400", card: "border-l-emerald-500" },
  lost: { title: "Said no", hint: "Offered in these days", icon: ThumbsDown, bar: "bg-muted-foreground/50", icons: "text-muted-foreground", card: "border-l-muted-foreground/50" },
}
const STAGES: OpenStage[] = ["quoted", "thinking", "emi"]
const EMI_MONTHS = 6
/** Cards drawn in the first column; the search finds the others. */
const LEADS_SHOWN = 40
const START: DateRangeValue = { from: addDays(TODAY, -29), to: TODAY }

interface Lead {
  patient: Patient
  doctorId: string
  date: string
  what: string
  /** What the doctor wrote in the treatment plan. */
  items?: PackageItem[]
}

function usePipeline(range: DateRangeValue) {
  const { branch } = useBranch()
  const { appointments } = useAppointments()
  const { invoices, records, sessionsUsed } = useClinicRecords()
  const patients = usePatients()
  const all = useProposals()
  return useMemo(() => {
    const inRange = (date: string) => date >= range.from && date <= range.to
    const proposals = inBranch(all, branch)
    const owned = withSessionsUsed(packages, sessionsUsed)
    const running = owned.filter((p) => p.usedSessions < p.totalSessions && p.validTill >= TODAY)
    const people = new Map(patients.map((p) => [p.id, p]))

    const consults = inBranch(appointments, branch)
      .filter((a) => a.type === "Consultation" && a.status === "Completed" && inRange(a.date))
      .sort((a, b) => (b.date + b.start).localeCompare(a.date + a.start))
    const lastConsult = new Map<string, (typeof consults)[number]>()
    for (const a of consults) if (!lastConsult.has(a.patientId)) lastConsult.set(a.patientId, a)

    const plans = new Map(records.flatMap((r) => (r.kind === "plan" ? [[r.patientId, r] as const] : [])))
    const taken = new Set([...running.map((p) => p.patientId), ...proposals.filter((p) => p.stage !== "won").map((p) => p.patientId)])
    const leads = [...lastConsult.values()].flatMap((a): Lead[] => {
      const patient = people.get(a.patientId)
      if (!patient || taken.has(a.patientId)) return []
      return [{ patient, doctorId: a.doctorId, date: a.date, what: procedureName(a.procedureId), items: plans.get(a.patientId)?.items }]
    })
    // Those the doctor already wrote a plan for are the easiest to offer something.
    leads.sort((a, b) => Number(!!b.items) - Number(!!a.items))

    const offered = proposals.filter((p) => inRange(p.createdOn))
    const open = proposals.filter(isOpen).sort((a, b) => a.followUpOn.localeCompare(b.followUpOn))
    const sales = salesOf(inBranch(owned, branch).filter((p) => inRange(p.purchasedOn)))
    const booked = new Set(appointments.filter((a) => a.date >= TODAY && !["Cancelled", "No Show", "Completed"].includes(a.status)).map((a) => `${a.patientId}:${a.procedureId}`))
    const renewals = inBranch(running, branch)
      .filter((p) => (p.totalSessions - p.usedSessions <= 2 || p.validTill <= addDays(TODAY, 30)) && !open.some((o) => o.patientId === p.patientId))
      .sort((a, b) => a.totalSessions - a.usedSessions - (b.totalSessions - b.usedSessions) || a.validTill.localeCompare(b.validTill))
    const reached = new Set(offered.filter((p) => lastConsult.has(p.patientId)).map((p) => p.patientId)).size
    return { consulted: lastConsult.size, reached, leads, offered, open, sales, booked, renewals, lost: offered.filter((p) => p.stage === "lost") }
    // Packages sold are not passed, but every sale adds a bill.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, branch, appointments, invoices, records, sessionsUsed, patients, range])
}

const sum = (list: { price: number }[]) => list.reduce((n, p) => n + p.price, 0)
const daysText = (n: number) => `${n} ${n === 1 ? "day" : "days"}`
const dueText = (date: string) => (date < TODAY ? `${daysText(dayDiff(TODAY, date))} late` : date === TODAY ? "Today" : formatDateShort(date))

/** The way from a consultation to a package, and the numbers that matter beside it. */
function Journey({ data }: { data: ReturnType<typeof usePipeline> }) {
  const { consulted, reached, offered, open, sales, lost } = data
  const won = offered.filter((p) => p.stage === "won").length
  const sold = sales.reduce((n, s) => n + s.amount, 0)
  const due = open.filter((p) => p.followUpOn <= TODAY)
  const steps = [
    { label: "Consulted", value: formatNumber(consulted), note: "patients seen", icon: Stethoscope, look: "bg-white/8" },
    { label: "Offered a package", value: formatNumber(offered.length), note: consulted ? `${formatPercent(reached / consulted)} of those consulted` : "no consultations", icon: FileText, look: "bg-white/14" },
    { label: "Deciding now", value: formatNumber(open.length), note: `${formatINRCompact(sum(open))} on offer`, icon: Hourglass, look: "bg-white/20" },
    { label: "Enrolled", value: formatNumber(sales.length), note: `${formatINRCompact(sold)} in packages`, icon: PackageCheck, look: "bg-[#9fe042] text-slate-900" },
  ]
  const facts = [
    { label: "Follow-ups due", value: due.length, alert: due.some((p) => p.followUpOn < TODAY) },
    { label: "Offers that ended in a yes", value: won + lost.length ? formatPercent(won / (won + lost.length)) : "—" },
    { label: "Average package sold", value: sales.length ? formatINR(Math.round(sold / sales.length)) : "—" },
    { label: "Said no", value: lost.length },
  ]
  return (
    <section aria-label="From consultation to package" className="relative overflow-hidden rounded-2xl bg-linear-to-br from-[#0b1f38] via-[#153a66] to-[#2d5f9a] text-white shadow-lg shadow-primary/15">
      <div aria-hidden className="pointer-events-none absolute -top-32 right-0 size-96 rounded-full bg-[#6bc3b6]/25 blur-3xl" />
      <ol className="relative grid grid-cols-2 gap-2 p-4 max-md:p-3 md:grid-cols-4 md:gap-1.5">
        {steps.map(({ label, value, note, icon: Icon, look }, i) => (
          <li
            key={label}
            className={cn(
              "flex min-w-0 items-center gap-3 py-3.5 pr-8 pl-5 max-md:rounded-xl max-md:px-3 max-md:py-2.5",
              look,
              // Arrows that fit into each other.
              i === 0 ? "md:rounded-l-xl md:[clip-path:polygon(0_0,calc(100%-20px)_0,100%_50%,calc(100%-20px)_100%,0_100%)]" : i === 3 ? "md:-ml-4 md:rounded-r-xl md:pl-10 md:[clip-path:polygon(0_0,100%_0,100%_100%,0_100%,20px_50%)]" : "md:-ml-4 md:pl-10 md:[clip-path:polygon(0_0,calc(100%-20px)_0,100%_50%,calc(100%-20px)_100%,0_100%,20px_50%)]"
            )}
          >
            <Icon className="size-6 shrink-0 opacity-80 max-lg:hidden" aria-hidden />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[13px] opacity-85">{label}</span>
              <span className="block text-3xl font-semibold">{value}</span>
              <span className="block truncate text-xs opacity-80">{note}</span>
            </span>
          </li>
        ))}
      </ol>
      <dl className="relative grid grid-cols-2 gap-px border-t border-white/10 bg-white/10 md:grid-cols-4">
        {facts.map((f) => (
          <div key={f.label} className="flex items-baseline gap-2 bg-[#0b1f38]/45 px-5 py-2.5 max-md:flex-col-reverse max-md:gap-0">
            <dd className={cn("text-lg font-semibold", f.alert && "text-amber-300")}>{f.value}</dd>
            <dt className="truncate text-xs text-white/75">{f.label}</dt>
          </div>
        ))}
      </dl>
    </section>
  )
}

function CardShell({ look, dragId, children }: { look: string; dragId?: string; children: React.ReactNode }) {
  return (
    <li
      draggable={!!dragId}
      onDragStart={(e) => {
        if (!dragId) return
        e.dataTransfer.setData("text/plain", dragId)
        e.dataTransfer.effectAllowed = "move"
      }}
      className={cn("space-y-2 rounded-xl border border-l-4 bg-card p-2.5 shadow-xs transition-shadow hover:shadow-md", look, dragId && "cursor-grab active:cursor-grabbing")}
    >
      {children}
    </li>
  )
}

function Who({ patient, note, base }: { patient: Patient; note: string; base: string }) {
  return (
    <Link href={`${base}/patients/${patient.id}`} draggable={false} className={cn("flex min-w-0 flex-1 items-center gap-2 rounded-md", FOCUS)}>
      <PatientAvatar patient={patient} className="size-8" />
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-sm font-medium">{patient.name}</span>
        <span className="block truncate text-xs text-muted-foreground">{note}</span>
      </span>
    </Link>
  )
}

function Contact({ proposal: p }: { proposal: Proposal }) {
  const patient = getPatient(p.patientId)
  const link = whatsappOffer(p, formatINR(withTax(p)))
  if (!patient) return null
  return (
    <>
      <Button size="icon-sm" variant="ghost" asChild>
        <a href={`tel:${patient.phone.replace(/\s/g, "")}`} aria-label={`Call ${patient.name}`} title={patient.phone}>
          <Phone />
        </a>
      </Button>
      {link && (
        <Button size="icon-sm" variant="ghost" asChild>
          <a href={link} target="_blank" rel="noreferrer" aria-label={`Send the offer to ${patient.name} on WhatsApp`} title="Send the offer on WhatsApp">
            <MessageCircle />
          </a>
        </Button>
      )}
    </>
  )
}

const moveTo = (p: Proposal, stage: OpenStage) => {
  if (p.stage === stage) return
  const undo = changeProposal(p.id, { stage, lostReason: undefined })
  toast.success(`${getPatient(p.patientId)?.name}: ${COLUMNS[stage].title}`, { action: { label: "Undo", onClick: undo } })
}
const followUpIn = (p: Proposal, days: number) => {
  const undo = changeProposal(p.id, { followUpOn: addDays(TODAY, days) })
  toast.success(`Next follow-up with ${getPatient(p.patientId)?.name} on ${formatDateShort(addDays(TODAY, days))}`, { action: { label: "Undo", onClick: undo } })
}

function OfferMenu({ proposal: p }: { proposal: Proposal }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="icon-sm" variant="ghost" aria-label={`More for ${getPatient(p.patientId)?.name}`} className="-mr-1 shrink-0">
          <EllipsisVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel>Move to</DropdownMenuLabel>
        {STAGES.filter((s) => s !== p.stage).map((s) => {
          const Icon = COLUMNS[s].icon
          return (
            <DropdownMenuItem key={s} onSelect={() => moveTo(p, s)}>
              <Icon /> {COLUMNS[s].title}
            </DropdownMenuItem>
          )
        })}
        {isOpen(p) && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Follow up again</DropdownMenuLabel>
            {[1, 3, 7].map((n) => (
              <DropdownMenuItem key={n} onSelect={() => followUpIn(p, n)}>
                <CalendarClock /> {n === 1 ? "Tomorrow" : `In ${n} days`}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Said no</DropdownMenuLabel>
            {LOST_REASONS.map((r) => (
              <DropdownMenuItem key={r} onSelect={() => sayNo(p, r)}>
                <ThumbsDown /> {r}
              </DropdownMenuItem>
            ))}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function sayNo(p: Proposal, lostReason?: string) {
  const undo = changeProposal(p.id, { stage: "lost", lostReason })
  toast.success(`${getPatient(p.patientId)?.name} said no`, { description: lostReason, action: { label: "Undo", onClick: undo } })
}

function OfferCard({ proposal: p, base, several, onEnroll }: { proposal: Proposal; base: string; several: boolean; onEnroll: () => void }) {
  const patient = getPatient(p.patientId)
  if (!patient) return null
  const total = withTax(p)
  return (
    <CardShell look={COLUMNS[p.stage].card} dragId={p.id}>
      <div className="flex items-start gap-1">
        <Who patient={patient} base={base} note={several ? `${staffName(p.doctorId)} · ${branchName(p.branchId)}` : staffName(p.doctorId)} />
        <OfferMenu proposal={p} />
      </div>
      <p className="line-clamp-2 text-[13px] leading-snug">{p.name}</p>
      <p className="flex items-center justify-between gap-2">
        <span className="font-semibold tabular-nums">{formatINR(p.price)}</span>
        {isOpen(p) ? (
          <span title="Next follow-up" className={cn("inline-flex h-5 items-center gap-1 rounded-full bg-muted px-2 text-[11px] font-medium text-muted-foreground", p.followUpOn === TODAY && "bg-amber-500/15 text-amber-700 dark:text-amber-300", p.followUpOn < TODAY && "bg-rose-500/12 text-rose-700 dark:text-rose-300")}>
            <CalendarClock className="size-3" aria-hidden /> {dueText(p.followUpOn)}
          </span>
        ) : (
          <span className="truncate text-xs text-muted-foreground">{p.lostReason}</span>
        )}
      </p>
      {p.stage === "emi" && (
        <p className="rounded-md bg-violet-500/10 px-2 py-1 text-xs text-violet-700 dark:text-violet-300">
          About {formatINR(Math.ceil(total / EMI_MONTHS))} × {EMI_MONTHS} months
        </p>
      )}
      {isOpen(p) && (
        <div className="-mb-1 flex items-center gap-0.5 border-t pt-1.5">
          <Contact proposal={p} />
          <DeskButton className="ml-auto" variant="outline" onClick={onEnroll}>
            <PackageCheck /> Enroll
          </DeskButton>
        </div>
      )}
    </CardShell>
  )
}

function LeadCard({ lead: l, base, onPropose }: { lead: Lead; base: string; onPropose: () => void }) {
  return (
    <CardShell look={COLUMNS.lead.card} dragId={`lead:${l.patient.id}`}>
      <Who patient={l.patient} base={base} note={`${formatDateShort(l.date)} · ${staffName(l.doctorId)}`} />
      <p className={cn("line-clamp-2 text-[13px] leading-snug", !l.items && "text-muted-foreground")}>{l.items ? `Doctor's plan: ${itemsText(l.items)}` : l.what}</p>
      <DeskButton variant="outline" className="w-full" onClick={onPropose}>
        <Plus /> Make proposal
      </DeskButton>
    </CardShell>
  )
}

function SaleCard({ sale: s, base, booked, onBook }: { sale: Sale; base: string; booked: Set<string>; onBook: (procedureId: string) => void }) {
  const patient = getPatient(s.patientId)
  if (!patient) return null
  const used = s.parts.reduce((n, p) => n + p.usedSessions, 0)
  const total = s.parts.reduce((n, p) => n + p.totalSessions, 0)
  const left = s.parts.find((p) => p.usedSessions < p.totalSessions)
  const next = s.parts.some((p) => booked.has(`${p.patientId}:${p.procedureId}`))
  return (
    <CardShell look={COLUMNS.won.card}>
      <Who patient={patient} base={base} note={`Bought ${formatDateShort(s.date)}`} />
      <p className="line-clamp-2 text-[13px] leading-snug">{s.parts.map((p) => p.name).join(" + ")}</p>
      <p className="flex items-center justify-between gap-2">
        <span className="font-semibold tabular-nums">{formatINR(s.amount)}</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {used} of {total} done
        </span>
      </p>
      {left &&
        (next ? (
          <p className="flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <Check className="size-3.5" aria-hidden /> Next session is booked
          </p>
        ) : (
          <DeskButton variant="outline" className="w-full" onClick={() => onBook(left.procedureId)}>
            <CalendarPlus /> {used ? "Book next session" : "Book first session"}
          </DeskButton>
        ))}
    </CardShell>
  )
}

function Column({ id, count, value, onDropCard, children }: { id: ColumnId; count: number; value?: number; onDropCard?: (cardId: string) => void; children: React.ReactNode }) {
  const [over, setOver] = useState(false)
  const { title, hint, icon: Icon, bar, icons } = COLUMNS[id]
  return (
    <section
      aria-label={title}
      onDragOver={(e) => {
        if (!onDropCard) return
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        onDropCard?.(e.dataTransfer.getData("text/plain"))
      }}
      className={cn("flex h-[600px] w-64 shrink-0 flex-col overflow-hidden rounded-2xl border bg-muted/50 transition-colors xl:w-auto xl:min-w-0 xl:flex-1", over && "border-primary bg-primary/10")}
    >
      <span className={cn("h-1 shrink-0", bar)} aria-hidden />
      <header className="flex shrink-0 items-center gap-2 px-3 py-2.5">
        <Icon className={cn("size-4 shrink-0", icons)} aria-hidden />
        <div className="min-w-0 flex-1 leading-tight">
          <h3 className="truncate text-sm font-semibold">{title}</h3>
          <p className="truncate text-xs text-muted-foreground">{value ? formatINRCompact(value) : hint}</p>
        </div>
        <span className="rounded-full bg-card px-2 py-0.5 text-xs font-semibold tabular-nums shadow-xs">{formatNumber(count)}</span>
      </header>
      <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto px-2 pt-1 pb-2">
        {children}
        {!count && <li className="px-3 py-8 text-center text-sm text-muted-foreground">{onDropCard ? "Nothing here. Drag a card in." : "Nothing here."}</li>}
      </ul>
    </section>
  )
}

export function PipelineDashboard({ base }: { base: string }) {
  const { branch } = useBranch()
  const { invoices } = useClinicRecords()
  const [range, setRange] = useState(START)
  const [query, setQuery] = useState("")
  const [showLost, setShowLost] = useState(false)
  const [proposing, setProposing] = useState<ProposalPrefill | null>(null)
  const [enrollingId, setEnrollingId] = useState("")
  const [billId, setBillId] = useState("")
  const [booking, setBooking] = useState<{ patientId: string; branchId: string; procedureId: string } | null>(null)

  const data = usePipeline(range)
  const { open, booked, renewals } = data
  const several = isSeveral(branch)

  const q = query.trim().toLowerCase()
  const digits = q.replace(/\D/g, "")
  const found = (patientId: string) => {
    const p = getPatient(patientId)
    return !q || (!!p && (p.name.toLowerCase().includes(q) || p.uhid.toLowerCase().includes(q) || (digits.length > 3 && p.phone.replace(/\D/g, "").includes(digits))))
  }
  const leads = data.leads.filter((l) => found(l.patient.id))
  const offers = open.filter((p) => found(p.patientId))
  const sales = data.sales.filter((s) => found(s.patientId))
  const lost = data.lost.filter((p) => found(p.patientId))
  const enrolling = open.find((p) => p.id === enrollingId)
  const bill = invoices.find((i) => i.id === billId)

  const due = open.filter((p) => p.followUpOn <= TODAY)
  const byDoctor = [...Map.groupBy(open, (p) => p.doctorId)].map(([id, list]) => ({ id, count: list.length, value: sum(list) })).sort((a, b) => b.value - a.value)
  const most = Math.max(1, ...byDoctor.map((d) => d.value))

  const propose = (l: Lead) => setProposing({ patientId: l.patient.id, doctorId: l.doctorId, items: l.items })
  const drop = (to: OpenStage | "won" | "lost") => (cardId: string) => {
    const lead = data.leads.find((l) => `lead:${l.patient.id}` === cardId)
    // Somebody without an offer needs one first.
    if (lead) return to !== "lost" && propose(lead)
    const p = [...open, ...data.lost].find((x) => x.id === cardId)
    if (!p || p.stage === to) return
    if (to === "won") return isOpen(p) ? setEnrollingId(p.id) : undefined
    if (to === "lost") return sayNo(p)
    moveTo(p, to)
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <h1 className="sr-only">Consultation and package pipeline</h1>
      <div className="z-10 -my-2 flex flex-wrap items-center gap-2 rounded-b-2xl bg-background py-2 md:sticky md:top-14">
        <DateRangeFilter value={range} onChange={setRange} />
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search the board" placeholder="Name, phone or UHID…" className="h-8 pl-8" />
        </div>
        <span className="flex-1 max-sm:hidden" />
        <DeskButton variant="outline" aria-pressed={showLost} onClick={() => setShowLost((s) => !s)}>
          <ThumbsDown /> {showLost ? "Hide who said no" : "Show who said no"}
        </DeskButton>
        <DeskButton onClick={() => setProposing({})}>
          <Plus /> New proposal
        </DeskButton>
      </div>

      <Journey data={data} />

      <div role="group" aria-label="Board" className="flex gap-3 overflow-x-auto pb-1">
        <Column id="lead" count={leads.length}>
          {leads.slice(0, LEADS_SHOWN).map((l) => (
            <LeadCard key={l.patient.id} lead={l} base={base} onPropose={() => propose(l)} />
          ))}
          {leads.length > LEADS_SHOWN && <li className="px-3 py-2 text-center text-xs text-muted-foreground">{formatNumber(leads.length - LEADS_SHOWN)} more. Search to find someone.</li>}
        </Column>
        {STAGES.map((stage) => {
          const cards = offers.filter((p) => p.stage === stage)
          return (
            <Column key={stage} id={stage} count={cards.length} value={sum(cards)} onDropCard={drop(stage)}>
              {cards.map((p) => (
                <OfferCard key={p.id} proposal={p} base={base} several={several} onEnroll={() => setEnrollingId(p.id)} />
              ))}
            </Column>
          )
        })}
        <Column id="won" count={sales.length} value={sales.reduce((n, s) => n + s.amount, 0)} onDropCard={drop("won")}>
          {sales.map((s) => (
            <SaleCard key={s.id} sale={s} base={base} booked={booked} onBook={(procedureId) => setBooking({ patientId: s.patientId, branchId: s.branchId, procedureId })} />
          ))}
        </Column>
        {showLost && (
          <Column id="lost" count={lost.length} value={sum(lost)} onDropCard={drop("lost")}>
            {lost.map((p) => (
              <OfferCard key={p.id} proposal={p} base={base} several={several} onEnroll={() => setEnrollingId(p.id)} />
            ))}
          </Column>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Pane icon={PhoneCall} tone="rose" title="Follow up today" note={due.length ? `${due.length} to call, longest overdue first` : undefined} className="h-[380px]" bodyClassName="p-2">
          <ul>
            {due.map((p) => {
              const patient = getPatient(p.patientId)
              if (!patient) return null
              return (
                <li key={p.id} className="flex items-center gap-1 rounded-xl px-2 py-1.5 hover:bg-muted">
                  <Who patient={patient} base={base} note={`${formatINRCompact(p.price)} · ${p.name}`} />
                  <span className={cn("shrink-0 text-xs font-medium", p.followUpOn < TODAY ? "text-rose-700 dark:text-rose-400" : "text-amber-700 dark:text-amber-400")}>{dueText(p.followUpOn)}</span>
                  <Contact proposal={p} />
                  <Button size="icon-sm" variant="outline" aria-label={`Spoke to ${patient.name}, follow up in 3 days`} title="Spoke to them, follow up in 3 days" onClick={() => followUpIn(p, 3)}>
                    <Check />
                  </Button>
                </li>
              )
            })}
          </ul>
          {!due.length && <Nothing>Everyone has been followed up.</Nothing>}
        </Pane>

        <Pane icon={RefreshCw} tone="teal" title="Packages ending soon" note={renewals.length ? `${renewals.length} to renew, fewest sessions left first` : undefined} className="h-[380px]" bodyClassName="p-2">
          <ul>
            {renewals.map((k) => {
              const patient = getPatient(k.patientId)
              if (!patient) return null
              return (
                <li key={k.id} className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-muted">
                  <Who patient={patient} base={base} note={`${k.totalSessions - k.usedSessions} left · till ${formatDateShort(k.validTill)} · ${k.name}`} />
                  <DeskButton variant="outline" onClick={() => setProposing({ patientId: k.patientId, items: [{ procedureId: k.procedureId, sessions: k.totalSessions }] })}>
                    Offer again
                  </DeskButton>
                </li>
              )
            })}
          </ul>
          {!renewals.length && <Nothing>No package is about to end.</Nothing>}
        </Pane>

        <Pane icon={Stethoscope} tone="violet" title="Open offers by doctor" note={`${formatINRCompact(sum(open))} waiting for a yes`} className="lg:max-xl:col-span-2 xl:h-[380px]" bodyClassName="flex flex-col gap-3 p-4">
          {byDoctor.map((d) => (
            <div key={d.id} className="space-y-1.5">
              <p className="flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-medium">{staffName(d.id)}</span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {d.count} {d.count === 1 ? "offer" : "offers"} <b className="ml-1 text-sm font-semibold text-foreground">{formatINRCompact(d.value)}</b>
                </span>
              </p>
              <span className="block h-2 rounded-r bg-primary" style={{ width: `${(d.value / most) * 100}%` }} aria-hidden />
            </div>
          ))}
          {!byDoctor.length && <Nothing>No open offers.</Nothing>}
        </Pane>
      </div>

      {proposing && <ProposalDialog prefill={proposing} branch={branch} onOpenChange={(o) => !o && setProposing(null)} />}
      {enrolling && (
        <EnrollDialog
          proposal={enrolling}
          onOpenChange={(o) => !o && setEnrollingId("")}
          onSold={(sold) => {
            setEnrollingId("")
            setBillId(sold.id)
          }}
        />
      )}
      {bill && <CollectDialog invoice={bill} onOpenChange={(o) => !o && setBillId("")} />}
      {booking && <BookAppointmentDialog key={`${booking.patientId}${booking.procedureId}`} trigger={null} open onOpenChange={(o) => !o && setBooking(null)} branchId={booking.branchId} initialPatientId={booking.patientId} initialProcedureId={booking.procedureId} />}
    </div>
  )
}
