"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { Boxes, Building, CalendarClock, CalendarDays, CalendarX2, ChartColumn, ChevronRight, CircleCheck, Clock, FileWarning, Flame, Gauge, Gift, HardDrive, MessagesSquare, Package, PackageCheck, PackageX, Receipt, Star, Stethoscope, Target, TriangleAlert, TrendingUp, UserPlus, Users, Wallet, type LucideIcon } from "lucide-react"
import { useAppointments } from "@/components/appointment-store"
import { BookAppointmentDialog } from "@/components/book-appointment-dialog"
import { useBranch } from "@/components/branch-context"
import { DateRangeFilter, type DateRangeValue } from "@/components/date-range-filter"
import { MetricChart, MetricStrip, PaidBy, showMetric } from "@/components/modules/admin/dashboard-metrics"
import { BarRows, FilterChip, Headline, Nothing, Part, Rows, Share, Split, Tile } from "@/components/modules/admin/dashboard-tiles"
import { PatientAvatar } from "@/components/patient-avatar"
import { RegisterPatientDialog } from "@/components/register-patient-dialog"
import { StatusBadge } from "@/components/status-badge"
import { Button } from "@/components/ui/button"
import { unreadFor, useChat } from "@/components/use-chat"
import { useClinicRecords, withSessionsUsed } from "@/components/use-clinic-records"
import { useClinicSettings } from "@/components/use-clinic-settings"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { usePatients } from "@/components/use-patients"
import { useReviews } from "@/components/use-reviews"
import { TONES } from "@/components/workbench"
import { addDays, filterName, getPatient, getStaff, inFilter, NOW_TIME, oneBranchOf, packages, patientName, procedureName, staffName, TODAY } from "@/lib/data"
import { buildDashboard, type Dashboard, METRICS, type MetricId } from "@/lib/dashboard"
import { formatDateShort, formatINRCompact, formatMonth, formatNumber, formatPercent, formatTime } from "@/lib/format"
import { availableStock } from "@/lib/stock"
import { round1 } from "@/lib/storage"
import { cn } from "@/lib/utils"

const START: DateRangeValue = { from: addDays(TODAY, -29), to: TODAY }
const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

function LiveTile({ board, base }: { board: Dashboard; base: string }) {
  const { states, list } = board.today
  return (
    <>
      <ul className="grid grid-cols-5 gap-2 text-center">
        {states.map((s) => (
          <li key={s.label} className={cn("rounded-xl bg-muted/60 px-0.5 py-2.5", s.label === "Waiting" && s.value > 0 && "bg-amber-500/15")}>
            <span className="block text-2xl leading-tight font-semibold tabular-nums">{s.value}</span>
            <span className="block truncate text-xs text-muted-foreground">{s.label}</span>
          </li>
        ))}
      </ul>
      {list.length ? (
        <ul aria-label="Patients now and next" className="-mx-2">
          {list.slice(0, 6).map((a) => {
            const patient = getPatient(a.patientId)
            return (
              <li key={a.id}>
                <Link href={`${base}/patients/${a.patientId}`} className={cn("flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-muted", FOCUS)}>
                  {patient && <PatientAvatar patient={patient} className="size-9" />}
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-sm font-medium">{patientName(a.patientId)}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {formatTime(a.start)} · {staffName(a.doctorId)} · {procedureName(a.procedureId)}
                    </span>
                  </span>
                  <StatusBadge status={a.status} />
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        <Nothing>Nobody else is due today</Nothing>
      )}
    </>
  )
}

function TargetsTile({ board }: { board: Dashboard }) {
  const { score } = board
  const lines = score.lines.filter((l) => l.target && l.label !== "All customers")
  if (!lines.length) return <Nothing>No targets set for {filterName(score.filter)}. Open to set them.</Nothing>
  return (
    <ul className="flex flex-1 flex-col justify-between gap-4">
      {lines.map((l) => {
        const show = (n: number) => (l.money ? formatINRCompact(n) : formatNumber(n))
        const behind = (l.gap ?? 0) < 0
        return (
          <li key={l.label}>
            <p className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate font-medium">{l.label.replace("customers", "patients")}</span>
              <span className="shrink-0 tabular-nums">
                <b className="font-semibold">{show(l.done)}</b> <span className="text-muted-foreground">of {show(l.target!)}</span>
              </span>
            </p>
            <p className="relative my-1.5 h-2 rounded-full bg-muted" aria-hidden>
              <span className="block h-full rounded-full bg-[#257de0] transition-[width] duration-500 dark:bg-[#338ced]" style={{ width: `${Math.min(100, (l.pct ?? 0) * 100)}%` }} />
              <span className="absolute -top-1 h-4 w-0.5 rounded-full bg-foreground" style={{ left: `${Math.min(99, ((l.expected ?? 0) / l.target!) * 100)}%` }} />
            </p>
            <p className="flex justify-between gap-3 text-xs text-muted-foreground">
              <span className={cn("font-medium", behind ? "text-rose-700 dark:text-rose-400" : "text-emerald-700 dark:text-emerald-400")}>{behind ? `${show(-l.gap!)} behind` : "On track"}</span>
              {!!l.perDay && <span className="truncate">{show(l.perDay)} a day to reach it</span>}
            </p>
          </li>
        )
      })}
    </ul>
  )
}

/** From cool to hot; the number in each box says the same without the colour. */
const BUSY_LEVELS = [
  { name: "Quiet", look: "bg-[#5cc9ae] text-slate-900" },
  { name: "Normal", look: "bg-[#ffd75e] text-slate-900" },
  { name: "Busy", look: "bg-[#f58a3c] text-slate-900" },
  { name: "Very busy", look: "bg-[#c92a42] text-white" },
]

function BusyTile({ board }: { board: Dashboard }) {
  const { hours, cells } = board.busy
  const [at, setAt] = useState<string | null>(null)
  /** The level pointed at in the colour key; the other boxes fade. */
  const [only, setOnly] = useState<number | null>(null)
  const name = (day: number, hour: number) => `${WEEK[day]} ${formatTime(`${hour}:00`)}`
  const best = [...cells].sort((a, b) => b[1] - a[1])[0]
  if (!best) return <Nothing>No visits in these days</Nothing>
  // Four equal steps from the quietest hour with visits to the busiest one.
  const below = Math.min(...cells.values()) - 1
  const span = Math.max(BUSY_LEVELS.length, best[1] - below)
  const upTo = (level: number) => below + Math.floor((span * (level + 1)) / BUSY_LEVELS.length)
  const levelOf = (count: number) => BUSY_LEVELS.findIndex((_, i) => count <= upTo(i))
  const read = (key: string, count: number) => {
    const [d, h] = key.split(":").map(Number)
    return `${name(d, h)}: ${count} ${some(count, "visit")}${count ? ` (${BUSY_LEVELS[levelOf(count)].name.toLowerCase()})` : ""}`
  }
  return (
    <>
      <table className="min-h-72 w-full flex-1 table-fixed border-separate border-spacing-1 text-xs text-muted-foreground" onMouseLeave={() => setAt(null)}>
        <caption className="sr-only">Visits by weekday and hour</caption>
        <thead>
          <tr>
            <th className="w-8" />
            {hours.map((h) => (
              <th key={h} scope="col" className="pb-1 font-normal">
                {((h + 11) % 12) + 1}
                <span className="max-sm:sr-only">{h < 12 ? " AM" : " PM"}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {WEEK.map((day, d) => (
            <tr key={day}>
              <th scope="row" className="text-left leading-none font-normal">
                {day}
              </th>
              {hours.map((h) => {
                const count = cells.get(`${d}:${h}`) ?? 0
                const level = count ? levelOf(count) : -1
                return (
                  <td key={h} onMouseEnter={() => setAt(`${d}:${h}`)} className={cn("rounded-md p-0 text-center font-medium tabular-nums transition-opacity hover:ring-2 hover:ring-foreground", count ? BUSY_LEVELS[level].look : "bg-muted", only !== null && only !== level && "opacity-20")}>
                    {count || <span className="sr-only">0</span>}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="space-y-2.5 border-t pt-3">
        <p className="truncate text-[13px] text-muted-foreground">{at ? read(at, cells.get(at) ?? 0) : `Busiest is ${read(...best)}`}</p>
        <ul aria-label="What the colours mean" className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs" onMouseLeave={() => setOnly(null)}>
          <li className="flex items-center gap-1.5" onMouseEnter={() => setOnly(-1)}>
            <span className="size-3.5 rounded bg-muted ring-1 ring-border ring-inset" aria-hidden /> No visits
          </li>
          {BUSY_LEVELS.map(({ name, look }, i) => {
            const from = (i ? upTo(i - 1) : below) + 1
            if (from > best[1]) return null
            const to = Math.min(upTo(i), best[1])
            return (
              <li key={name} className="flex items-center gap-1.5" onMouseEnter={() => setOnly(i)}>
                <span className={cn("size-3.5 rounded", look)} aria-hidden />
                <span className="font-medium">{name}</span>
                <span className="text-muted-foreground tabular-nums">
                  {from === to ? from : `${from}–${to}`} {some(to, "visit")}
                </span>
              </li>
            )
          })}
        </ul>
      </div>
    </>
  )
}

function StarsTile({ board }: { board: Dashboard }) {
  const { stars, count, toApprove, unhappy } = board.feedback
  if (!count) return <Nothing>No reviews in these days</Nothing>
  return (
    <>
      <Headline value={<>{showMetric("rating", board.metrics.rating.value)} <span className="text-amber-500" aria-hidden>★</span></>} label={`${count} reviews`} side={[{ value: toApprove, label: "To approve" }]} />
      <div className="space-y-2">
        {stars.map((s) => (
          <div key={s.stars} className="flex items-center gap-3 text-sm tabular-nums">
            <span className="w-8 text-muted-foreground">{s.stars} ★</span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
              <span className="block h-full rounded-full bg-[#257de0] dark:bg-[#338ced]" style={{ width: `${(s.value / count) * 100}%` }} />
            </span>
            <span className="w-8 text-right font-medium">{s.value}</span>
          </div>
        ))}
      </div>
      {unhappy && (
        <blockquote className="mt-auto rounded-xl bg-muted/60 p-3 text-[13px]">
          <p className="font-medium">
            {patientName(unhappy.patientId)} gave {unhappy.rating} ★
          </p>
          <p className="line-clamp-3 text-muted-foreground">{unhappy.comment}</p>
        </blockquote>
      )}
    </>
  )
}

const some = (count: number, word: string) => (count === 1 ? word : `${word}s`)

interface Todo {
  icon: LucideIcon
  tone: keyof typeof TONES
  count: React.ReactNode
  text: string
  href: string
}

/** What somebody has to do something about, most pressing first. */
function todosFor(board: Dashboard, base: string, unread: { count: number; patientId?: string }): Todo[] {
  const { today, stock, owed, packages: pkg, feedback, messages, team, storage, score, patients } = board
  const all: (Todo | false)[] = [
    today.waiting > 0 && { icon: Clock, tone: "rose", count: today.waiting, text: `${some(today.waiting, "patient")} waiting now`, href: `${base}/front-desk` },
    unread.count > 0 && { icon: MessagesSquare, tone: "rose", count: unread.count, text: `unread ${some(unread.count, "message")}`, href: `${base}/patients/${unread.patientId}?tab=chat` },
    stock.out > 0 && { icon: PackageX, tone: "rose", count: stock.out, text: `${some(stock.out, "item")} out of stock`, href: `${base}/inventory` },
    stock.expired > 0 && { icon: CalendarX2, tone: "rose", count: stock.expired, text: `${some(stock.expired, "item")} with expired stock`, href: `${base}/inventory` },
    owed.bills > 0 && { icon: Wallet, tone: "amber", count: formatINRCompact(owed.amount), text: `unpaid on ${formatNumber(owed.bills)} ${some(owed.bills, "bill")}`, href: `${base}/billing` },
    today.unconfirmed > 0 && { icon: CalendarDays, tone: "amber", count: today.unconfirmed, text: `unconfirmed ${some(today.unconfirmed, "booking")} today`, href: `${base}/appointments` },
    pkg.ending > 0 && { icon: CalendarClock, tone: "amber", count: pkg.ending, text: `${some(pkg.ending, "package")} ending in 30 days`, href: `${base}/packages` },
    feedback.toApprove > 0 && { icon: Star, tone: "amber", count: feedback.toApprove, text: `${some(feedback.toApprove, "review")} to approve`, href: `${base}/feedback` },
    messages.failed > 0 && { icon: FileWarning, tone: "amber", count: messages.failed, text: `failed WhatsApp ${some(messages.failed, "message")}`, href: `${base}/whatsapp` },
    storage.nearlyFull.length > 0 && { icon: HardDrive, tone: "amber", count: storage.nearlyFull.length, text: `storage nearly full: ${storage.nearlyFull.join(", ")}`, href: `${base}/storage` },
    score.without.length > 0 && { icon: Target, tone: "amber", count: score.without.length, text: `without targets: ${score.without.join(", ")}`, href: `${base}/branches` },
    patients.toConvert > 0 && { icon: TrendingUp, tone: "sky", count: formatNumber(patients.toConvert), text: "consulted, no package yet", href: `${base}/pipeline` },
    pkg.lastSession > 0 && { icon: PackageCheck, tone: "sky", count: pkg.lastSession, text: `${some(pkg.lastSession, "package")} on the last session`, href: `${base}/packages` },
    team.total > team.here && { icon: Users, tone: "sky", count: team.total - team.here, text: "staff away today", href: `${base}/staff` },
  ]
  return all.filter((t) => t !== false)
}

export function AdminDashboard({ base }: { base: string }) {
  const { branch, setBranch, home, roomList, branchList } = useBranch()
  const { appointments } = useAppointments()
  const patients = usePatients()
  const feedback = useReviews()
  const { invoices, loyalty, sessionsUsed } = useClinicRecords()
  const { inventory, leaves } = useClinicSetup()
  const { targets } = useClinicSettings()
  const chat = useChat()

  const [range, setRange] = useState(START)
  /** The period to go back to after opening a single day. */
  const [cameFrom, setCameFrom] = useState<DateRangeValue | null>(null)
  const [metric, setMetric] = useState<MetricId>("collected")
  const [pickedDoctor, setPickedDoctor] = useState<string>()
  const [category, setCategory] = useState<string>()
  // A doctor of another branch is no longer a choice once the branch changes.
  const doctor = getStaff(pickedDoctor)
  const doctorId = doctor && inFilter(doctor.branchId, branch) ? doctor.id : undefined

  const board = useMemo(
    () => buildDashboard({ appointments, invoices, patients, feedback, packages: withSessionsUsed(packages, sessionsUsed), inventory, loyalty, leaves, rooms: roomList, targets }, { branch, ...range, doctorId, category }),
    // branchList is not passed, but a branch opened or closed changes the sums.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [appointments, invoices, patients, feedback, sessionsUsed, inventory, loyalty, leaves, roomList, branchList, targets, branch, range, doctorId, category]
  )
  const { stock, loyalty: points, packages: pkg, patients: people } = board

  const done = board.today.states[3].value
  const due = board.today.states.reduce((n, x) => n + x.value, 0)

  const unread = unreadFor(chat, "clinic").filter((m) => inFilter(getPatient(m.patientId)?.branchId ?? "", branch))
  const todos = todosFor(board, base, { count: unread.length, patientId: unread[0]?.patientId })
  const picked = (id: string, current?: string) => (current ? id === current : undefined)
  const openDay = (date: string) => {
    setCameFrom((c) => c ?? range)
    setRange({ from: date, to: date })
  }

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <h1 className="sr-only">Dashboard</h1>
      <div className="z-10 -my-2 flex flex-wrap items-center gap-2 rounded-b-2xl bg-background py-2 md:sticky md:top-14">
        <DateRangeFilter
          value={range}
          onChange={(next) => {
            setCameFrom(null)
            setRange(next)
          }}
        />
        {cameFrom && (
          <FilterChip
            onClear={() => {
              setRange(cameFrom)
              setCameFrom(null)
            }}
          >
            Only {formatDateShort(range.from)}
          </FilterChip>
        )}
        {branch !== home && <FilterChip onClear={() => setBranch(home)}>{filterName(branch)}</FilterChip>}
        {doctorId && <FilterChip onClear={() => setPickedDoctor(undefined)}>{staffName(doctorId)}</FilterChip>}
        {category && <FilterChip onClear={() => setCategory(undefined)}>{category}</FilterChip>}
        <p className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground max-lg:hidden">{board.beforeDays ? board.days === 1 ? `Arrows compare with the day before${range.to === TODAY ? "; today is not over yet" : ""}` : `Arrows compare with the ${board.beforeDays} days before, per day` : "No earlier records to compare with"}</p>
        <RegisterPatientDialog defaultBranch={branch} base={base}>
          <Button variant="outline" size="sm" className="text-[13px]!">
            <UserPlus /> Register patient
          </Button>
        </RegisterPatientDialog>
        <BookAppointmentDialog
          branchId={oneBranchOf(branch)}
          trigger={
            <Button size="sm" className="text-[13px]!">
              <CalendarDays /> New appointment
            </Button>
          }
        />
      </div>

      <MetricStrip board={board} value={metric} onChange={setMetric} />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Tile icon={ChartColumn} title={`${METRICS[metric].label} by day`} note={`${board.chartDays > board.days ? `${board.chartDays} days up to ${formatDateShort(range.to)}` : `${formatDateShort(range.from)} to ${formatDateShort(range.to)}`}. Click a day to open it.`} href={`${base}/reports`} className="xl:col-span-8">
          <MetricChart board={board} metric={metric} from={range.from} onDay={openDay} />
          <PaidBy modes={board.modes} />
        </Tile>
        <Tile icon={Target} tone="violet" title="Targets" note={`Day ${board.score.elapsed} of ${board.score.days} in ${formatMonth(board.score.month)}. Black mark: due by today`} href={`${base}/branches`} className="xl:col-span-4">
          <TargetsTile board={board} />
        </Tile>
      </div>

      <Part title="Today" note={`As of ${formatTime(NOW_TIME)}`}>
        <Tile icon={Flame} tone="amber" title="Clinic right now" note={`${board.rooms.free} of ${board.rooms.total} rooms free`} href={`${base}/front-desk`} className="md:col-span-2 xl:col-span-5">
          <LiveTile board={board} base={base} />
        </Tile>
        <Tile icon={TriangleAlert} tone="rose" title="Needs attention" note={todos.length ? `${todos.length} things to look at, most pressing first` : undefined} href={`${base}/front-desk`} className="md:col-span-2 xl:col-span-7">
          {todos.length ? (
            <ul className="grid gap-2 sm:grid-cols-2">
              {todos.map(({ icon: Icon, tone, count, text, href }) => (
                <li key={text} className="sm:last:odd:col-span-2">
                  <Link href={href} className={cn("group flex h-full min-h-13 items-center gap-3 rounded-xl border px-3 py-1.5 text-sm transition-colors hover:border-primary/40 hover:bg-primary/5", FOCUS)}>
                    <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", TONES[tone])}>
                      <Icon className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1 leading-snug">
                      <b className="font-semibold tabular-nums">{count}</b> {text}
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Nothing>
              <span className="flex items-center gap-1.5">
                <CircleCheck className="size-4 text-emerald-600" aria-hidden /> All clear
              </span>
            </Nothing>
          )}
        </Tile>
      </Part>

      <Part title="Where the money comes from" note="Click a treatment, branch or doctor to see the dashboard for only that one">
        <Tile icon={Receipt} tone="emerald" title="Treatments" note="Money collected" href={`${base}/billing`} className="xl:col-span-6">
          <BarRows label="Filter by treatment" rows={board.categories.map((c) => ({ ...c, detail: `${formatNumber(c.bills)} ${some(c.bills, "bill")}` }))} chosen={(id) => picked(id, category)} onChoose={(id) => setCategory((c) => (c === id ? undefined : id))} format={formatINRCompact} />
        </Tile>
        <Tile icon={Building} tone="sky" title="Branches" note="Money collected, and this month's target" href={`${base}/branches`} className="xl:col-span-6">
          <BarRows label="Filter by branch" rows={board.branches.map((b) => ({ ...b, detail: `${formatNumber(b.bills)} ${some(b.bills, "visit")} · ${b.target.pct === undefined ? "no target" : `${formatPercent(b.target.pct)} of target`}` }))} chosen={(id) => (branch === "all" ? undefined : inFilter(id, branch))} onChoose={(id) => setBranch(branch === id ? "all" : id)} format={formatINRCompact} />
        </Tile>
        <Tile icon={Stethoscope} tone="teal" title="Doctors" note="Money collected on their visits" href={`${base}/staff`} className="xl:col-span-6">
          <BarRows label="Filter by doctor" rows={board.doctors.map((d) => ({ ...d, detail: `${formatNumber(d.bills)} ${some(d.bills, "visit")}` }))} chosen={(id) => picked(id, doctorId)} onChoose={(id) => setPickedDoctor(doctorId === id ? undefined : id)} format={formatINRCompact} />
        </Tile>
        <Tile icon={CalendarDays} title="Busy hours" note="Number of visits by day and hour" href={`${base}/appointments`} className="xl:col-span-6">
          <BusyTile board={board} />
        </Tile>
      </Part>

      <Part title="Patients, stock and team">
        <Tile icon={Users} tone="sky" title="Patients" note={`${formatNumber(people.total)} on file`} href={`${base}/patients`} className="xl:col-span-4">
          <Headline value={formatNumber(people.seen)} label="Patients seen" side={[{ value: formatNumber(board.metrics.newPatients.value ?? 0), label: "New" }]} />
          <Share label="Came again" value={people.again} of={people.seen} text={formatNumber(people.again)} title="Seen more than once in these days" />
          <Share label="Had a treatment" value={people.treated} of={people.seen} text={formatNumber(people.treated)} />
          <Share label="On a package" value={people.withPackage} of={people.seen} text={formatNumber(people.withPackage)} />
          <div className="mt-auto space-y-2 border-t pt-4">
            <p className="text-[13px] font-medium">How they booked</p>
            <Split label="How they booked" items={board.sources} />
          </div>
        </Tile>
        <Tile icon={Package} tone="violet" title="Packages" note={`${pkg.sold} sold in these days`} href={`${base}/packages`} className="xl:col-span-4">
          <Headline value={pkg.open} label="Active packages" side={[{ value: formatINRCompact(pkg.value), label: "Still to give" }]} />
          <Share label="Sessions used" value={pkg.used} of={pkg.total} text={`${pkg.used} of ${pkg.total}`} />
          <Rows label="Fewest sessions left" rows={pkg.next.slice(0, 4).map((p) => ({ id: p.id, href: `${base}/patients/${p.patientId}?tab=packages`, name: patientName(p.patientId), note: p.name, value: `${p.left} left` }))} />
        </Tile>
        <Tile icon={Gift} tone="amber" title="Loyalty" note={points.levels.map((l) => `${formatNumber(l.value)} ${l.label}`).join(" · ")} href={`${base}/loyalty`} className="xl:col-span-4">
          <Headline value={formatNumber(points.balance)} label="Points to be used" side={[{ value: `+${formatNumber(points.earned)}`, label: "Earned" }]} />
          <Share label="Points used on bills" value={points.used} of={points.earned} text={formatNumber(points.used)} title="In these days, next to points earned" />
          <Rows label="Most points" rows={points.top.slice(0, 4).map((p) => ({ id: p.id, href: `${base}/patients/${p.id}?tab=loyalty`, name: p.name, note: p.uhid, value: formatNumber(p.loyaltyPoints) }))} />
        </Tile>
        <Tile icon={Boxes} tone="teal" title="Inventory" note={`${stock.items} items`} href={`${base}/inventory`} className="xl:col-span-4">
          <Headline value={formatINRCompact(stock.value)} label="Stock value" side={[{ value: stock.short.length, label: "Low or out" }, { value: stock.expiring, label: "Expiring" }]} />
          {stock.short.length ? (
            <Rows
              label="Order these first"
              rows={stock.short.slice(0, 4).map((i) => {
                const left = availableStock(i, TODAY)
                return { id: i.id + i.branchId, href: `${base}/inventory`, name: i.name, note: filterName(i.branchId), value: <span className={left ? "text-amber-700 dark:text-amber-400" : "text-rose-700 dark:text-rose-400"}>{left ? `${left} left` : "Out"}</span> }
              })}
            />
          ) : (
            <Nothing>Everything is in stock</Nothing>
          )}
          <Link href={`${base}/pharmacy`} className={cn("mt-auto flex items-center gap-3 rounded-xl bg-muted/60 p-3 text-[13px] hover:bg-muted", FOCUS)}>
            <span className="min-w-0 flex-1">
              <span className="block text-muted-foreground">Pharmacy best seller</span>
              <span className="block truncate font-medium">{stock.bestSeller ? stock.bestSeller[0] : "Nothing sold in these days"}</span>
            </span>
            {stock.bestSeller && <span className="shrink-0 font-semibold tabular-nums">{formatINRCompact(stock.bestSeller[1])}</span>}
          </Link>
        </Tile>
        <Tile icon={Star} tone="amber" title="Feedback" note="What patients said in these days" href={`${base}/feedback`} className="xl:col-span-4">
          <StarsTile board={board} />
        </Tile>
        <Tile icon={Gauge} tone="emerald" title="Operations" note="Today" href={`${base}/staff`} className="xl:col-span-4">
          <div className="flex flex-1 flex-col justify-between gap-4">
            <Share label="Staff present" value={board.team.here} of={board.team.total} text={`${board.team.here} of ${board.team.total}`} />
            <Share label="Rooms in use" value={board.rooms.busy} of={board.rooms.total} text={`${board.rooms.busy} of ${board.rooms.total}`} />
            <Share label="Visits done" value={done} of={due} text={`${done} of ${due}`} />
            <Share label="Storage used" value={board.storage.used} of={board.storage.allotted} text={`${round1(board.storage.used)} of ${board.storage.allotted} GB`} warn={board.storage.nearlyFull.length > 0} />
            <Share label="WhatsApp messages sent, 7 days" value={board.messages.total - board.messages.failed} of={board.messages.total} text={board.messages.total ? formatPercent(1 - board.messages.failed / board.messages.total) : "—"} title={`${board.messages.failed} of ${board.messages.total} messages failed`} />
          </div>
        </Tile>
      </Part>
    </div>
  )
}
