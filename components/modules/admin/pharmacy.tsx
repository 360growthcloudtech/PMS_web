"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import { TextInput } from "@mantine/core"
import { ArrowLeftRight, ArrowRight, CalendarClock, CalendarX2, ChartColumn, CircleCheck, CircleSlash, ClipboardCheck, ClipboardList, Copy, HandCoins, Hourglass, IndianRupee, PackageCheck, PackageMinus, PackagePlus, Pill, Printer, Search, ShoppingCart, TriangleAlert, Trophy, UserRoundCheck, Warehouse } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { DateRangeFilter, type DateRangeValue } from "@/components/date-range-filter"
import { ChangeBadge, Columns, Filled, MetricChart, NumberCard, PartBar, perDay, Ring, showMetric, Wave } from "@/components/modules/admin/dashboard-metrics"
import { BarRows, FilterChip, Nothing, Part, Tile } from "@/components/modules/admin/dashboard-tiles"
import { GiveDialog } from "@/components/modules/admin/give-dialog"
import { ItemIcon } from "@/components/modules/admin/item-icon"
import { fromToday, ItemDetails, signed, SOON, toOrder, useMoves } from "@/components/modules/admin/stock-details"
import { ItemDialog, StockInDialog, StockOutDialog } from "@/components/modules/admin/stock-dialogs"
import { PatientAvatar } from "@/components/patient-avatar"
import { PrintSheet } from "@/components/print-sheet"
import { Button } from "@/components/ui/button"
import { useClinicRecords } from "@/components/use-clinic-records"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { usePharmacy } from "@/components/use-pharmacy"
import { addDays, branchName, filterName, getPatient, inBranch, inFilter, isSeveral, ORGANISATION, patientName, staffName, TODAY } from "@/lib/data"
import { buildDashboard } from "@/lib/dashboard"
import { formatDate, formatDateShort, formatINR, formatINRCompact, formatNumber } from "@/lib/format"
import { type Given, goodBatches, itemFor, type WaitingRx } from "@/lib/pharmacy"
import { availableStock, expiredStock, isExpired, stockKey, stockState, typeOf } from "@/lib/stock"
import type { InventoryItem, Prescription, StockBatch, StockMove } from "@/lib/types"
import { cn } from "@/lib/utils"

const START: DateRangeValue = { from: addDays(TODAY, -29), to: TODAY }
const FOCUS = "outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
const some = (count: number, word: string) => (count === 1 ? word : `${word}s`)
const dayName = (date: string) => (date === TODAY ? "Today" : date === addDays(TODAY, -1) ? "Yesterday" : formatDateShort(date))
const show = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })
/** Below the page header and the filters, which stay on top. */
const ANCHOR = "scroll-mt-32"

const expiresSoon = (b: StockBatch) => b.qty > 0 && b.expiry >= TODAY && b.expiry <= SOON

const LEVELS = {
  All: { label: "All", match: () => true },
  Low: { label: "Running low", match: (i: InventoryItem) => stockState(i, TODAY) === "Low stock" },
  Out: { label: "Finished", match: (i: InventoryItem) => stockState(i, TODAY) === "Out of stock" },
  Soon: { label: "Expiring soon", match: (i: InventoryItem) => i.batches.some(expiresSoon) },
  Expired: { label: "Expired", match: (i: InventoryItem) => expiredStock(i, TODAY) > 0 },
}
type Level = keyof typeof LEVELS

type Open =
  | { kind: "give"; waiting?: WaitingRx }
  | { kind: "in" | "details" | "edit"; key?: string }
  | { kind: "out"; key: string; type: StockMove["type"] }

function SearchBox({ label, value, onChange }: { label: string; value: string; onChange: (text: string) => void }) {
  return <TextInput size="xs" className="w-full sm:w-64" aria-label={label} placeholder={label} leftSection={<Search className="size-3.5" />} value={value} onChange={(e) => onChange(e.currentTarget.value)} />
}

/** A medicine on a waiting prescription, and whether the shelf has it. */
function MedicineChip({ medicine, shelf }: { medicine: Prescription["medicines"][number]; shelf: InventoryItem[] }) {
  const item = itemFor(medicine.name, shelf)
  const left = item ? availableStock(item, TODAY) : 0
  return (
    <li title={[medicine.dosage, medicine.frequency, medicine.duration].filter(Boolean).join(" · ")} className={cn("flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs", left ? "bg-muted/70" : "bg-rose-500/10 text-rose-800 dark:text-rose-300")}>
      {left ? <CircleCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden /> : <CircleSlash className="size-3.5" aria-hidden />}
      <span className="font-medium">{medicine.name}</span>
      <span className={left ? "text-muted-foreground" : ""}>{!item ? "not kept" : left ? `${left} left` : "finished"}</span>
    </li>
  )
}

function Queue({ waiting, inventory, base, onGive }: { waiting: WaitingRx[]; inventory: InventoryItem[]; base: string; onGive: (w: WaitingRx) => void }) {
  if (!waiting.length)
    return (
      <Nothing>
        <span className="flex items-center gap-1.5">
          <CircleCheck className="size-4 text-emerald-600" aria-hidden /> Everyone has their medicines
        </span>
      </Nothing>
    )
  return (
    <ul className="-mx-2 max-h-[30rem] divide-y overflow-y-auto px-2">
      {waiting.map((w) => {
        const { rx, medicines, branchId } = w
        const patient = getPatient(rx.patientId)
        const shelf = inventory.filter((i) => i.branchId === branchId)
        return (
          <li key={rx.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
            {patient && <PatientAvatar patient={patient} className="size-10 max-sm:hidden" />}
            <div className="min-w-0 flex-1 space-y-2">
              <div className="leading-snug">
                <Link href={`${base}/patients/${rx.patientId}`} className={cn("rounded text-sm font-semibold hover:underline", FOCUS)}>
                  {patientName(rx.patientId)}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {dayName(rx.date)} · {staffName(rx.doctorId)} · {rx.diagnosis} · {branchName(branchId)}
                </p>
              </div>
              <ul aria-label="Medicines" className="flex flex-wrap gap-1.5">
                {medicines.map((m) => (
                  <MedicineChip key={m.name} medicine={m} shelf={shelf} />
                ))}
              </ul>
              {medicines.length < rx.medicines.length && <p className="text-xs text-amber-700 dark:text-amber-400">The rest was already given</p>}
            </div>
            <Button size="sm" className="shrink-0 text-[13px]!" onClick={() => onGive(w)}>
              <Pill /> Give
            </Button>
          </li>
        )
      })}
    </ul>
  )
}

function StockBar({ item }: { item: InventoryItem }) {
  const left = availableStock(item, TODAY)
  const state = stockState(item, TODAY)
  // Full at three times the reorder level, as in inventory.
  const full = item.reorderLevel ? Math.min(100, (left / (item.reorderLevel * 3)) * 100) : left ? 100 : 0
  return (
    <span className="block min-w-28 space-y-1.5">
      <span className="flex items-baseline justify-between gap-2 leading-none">
        <span className="tabular-nums">
          <b className="font-semibold">{left}</b> <span className="text-xs text-muted-foreground">{item.unit}</span>
        </span>
        {state !== "In stock" && <span className={cn("text-[11px] font-semibold", left ? "text-amber-700 dark:text-amber-400" : "text-rose-700 dark:text-rose-400")}>{left ? "Low" : "Finished"}</span>}
      </span>
      <span className="block h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        <span className={cn("block h-full rounded-full", state === "Low stock" ? "bg-amber-500" : "bg-emerald-500")} style={{ width: `${full}%` }} />
      </span>
    </span>
  )
}

/** Only the first few; the full list is in inventory. */
const SHELF_ROWS = 5

function Shelf({ items, level, onLevel, lasts, severalBranches, allHref, onOpen }: { /** Most pressing first. */ items: InventoryItem[]; allHref: string; level: Level; onLevel: (l: Level) => void; lasts: (i: InventoryItem) => number | null; severalBranches: boolean; onOpen: (open: Open) => void }) {
  const [query, setQuery] = useState("")
  const words = query.trim().toLowerCase().split(/\s+/)
  const found = items.filter(LEVELS[level].match).filter((i) => words.every((w) => `${i.name} ${i.sku} ${i.category} ${i.supplier} ${i.batches.map((b) => b.no).join(" ")}`.toLowerCase().includes(w)))
  const shown = found.slice(0, SHELF_ROWS)
  const TH = "border-b px-3 py-2 text-left font-medium"
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="Show medicines" className="flex flex-1 flex-wrap gap-1.5">
          {(Object.keys(LEVELS) as Level[]).map((l) => (
            <button key={l} type="button" aria-pressed={level === l} onClick={() => onLevel(l)} className={cn("flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[13px]! transition-colors hover:bg-muted", FOCUS, level === l && "border-primary bg-primary text-primary-foreground hover:bg-primary")}>
              {LEVELS[l].label} <span className="font-semibold tabular-nums">{items.filter(LEVELS[l].match).length}</span>
            </button>
          ))}
        </div>
        <SearchBox label="Search medicine, code or batch" value={query} onChange={setQuery} />
      </div>
      {shown.length ? (
        <div className="-mx-4 overflow-x-auto border-y">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th className={cn(TH, "pl-4")}>Medicine</th>
                <th className={TH}>Left</th>
                <th className={TH}>Lasts about</th>
                <th className={TH}>Nearest expiry</th>
                <th className={cn(TH, "text-right")}>Price</th>
                <th className={cn(TH, "pr-4")}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="[&_td]:border-b [&_td]:px-3 [&_td]:py-2 [&_tr:last-child_td]:border-b-0">
              {shown.map((i) => {
                const key = stockKey(i)
                const days = lasts(i)
                // What can still be used; old batches are only counted beside it.
                const expiry = goodBatches(i)[0]?.expiry
                const old = expiredStock(i, TODAY)
                return (
                  <tr key={key} className="hover:bg-muted/40">
                    <td className="pl-4!">
                      <button type="button" title="See batches and movements" onClick={() => onOpen({ kind: "details", key })} className={cn("flex min-w-52 items-center gap-2.5 rounded-lg text-left", FOCUS)}>
                        <ItemIcon category={i.category} />
                        <span className="min-w-0 leading-tight">
                          <span className="block font-medium">{i.name}</span>
                          <span className="block text-xs text-muted-foreground">{severalBranches ? branchName(i.branchId) : i.category}</span>
                        </span>
                      </button>
                    </td>
                    <td className="w-44">
                      <StockBar item={i} />
                    </td>
                    <td className={cn("whitespace-nowrap tabular-nums", days !== null && days <= 7 ? "font-medium text-rose-700 dark:text-rose-400" : "text-muted-foreground")}>{days === null ? "–" : days > 90 ? "Over 3 months" : `${days} ${some(days, "day")}`}</td>
                    <td className="leading-tight whitespace-nowrap">
                      {expiry ? (
                        <>
                          {formatDate(expiry)}
                          <span className={cn("block text-xs", expiry <= SOON ? "font-medium text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>{fromToday(expiry)}</span>
                        </>
                      ) : (
                        !old && <span className="text-muted-foreground">–</span>
                      )}
                      {old > 0 && (
                        <span className="block text-xs font-medium text-rose-700 dark:text-rose-400">
                          {old} {i.unit} expired
                        </span>
                      )}
                    </td>
                    <td className="text-right tabular-nums">{i.price ? formatINR(i.price) : <span className="text-xs text-muted-foreground">Clinic use</span>}</td>
                    <td className="pr-4!">
                      <span className="flex justify-end gap-1.5">
                        <Button variant="ghost" size="icon-sm" className="bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground" title="Add new stock" aria-label={`Add stock of ${i.name}`} onClick={() => onOpen({ kind: "in", key })}>
                          <PackagePlus />
                        </Button>
                        <Button variant="ghost" size="icon-sm" className="bg-muted" disabled={!i.stock} title="Take out: used, damaged or returned" aria-label={`Take out ${i.name}`} onClick={() => onOpen({ kind: "out", key, type: "Used in clinic" })}>
                          <PackageMinus />
                        </Button>
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <Nothing>{query ? "No medicine with this name" : "Nothing here"}</Nothing>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-muted-foreground">{found.length > shown.length ? `${shown.length} of ${found.length}, most urgent first` : `${found.length} ${some(found.length, "medicine")}`}</p>
        <Button variant="outline" size="sm" className="text-[13px]!" asChild>
          <Link href={allHref}>
            See all in Inventory <ArrowRight />
          </Link>
        </Button>
      </div>
    </>
  )
}

/** Dosage labels on paper; the page itself stays as it is. */
function Labels({ given, how, onDone }: { given: Given; how?: Prescription; onDone: () => void }) {
  useEffect(() => {
    window.addEventListener("afterprint", onDone, { once: true })
    // After a moment, so the sheet is on the page and development's double effects print once.
    const timer = setTimeout(() => window.print(), 50)
    return () => {
      clearTimeout(timer)
      window.removeEventListener("afterprint", onDone)
    }
  }, [onDone])
  return (
    <PrintSheet>
      <h1 className="text-lg font-bold">{ORGANISATION.name}</h1>
      <p className="text-sm">
        {patientName(given.patientId)} · {formatDate(given.date)}
        {how && ` · ${staffName(how.doctorId)}`}
      </p>
      <ul className="mt-4 grid grid-cols-2 gap-3">
        {given.lines.map((l) => {
          const m = how?.medicines.find((x) => itemFor(l.name, [{ name: x.name, category: "Medicine" } as InventoryItem]))
          return (
            <li key={l.name} className="break-inside-avoid rounded border border-black p-3 text-sm">
              <b className="block text-base">{l.name}</b>
              {m && (
                <span className="block">
                  {m.dosage}, {m.frequency.toLowerCase()}, {m.duration.toLowerCase()}
                </span>
              )}
              <span className="block text-xs">
                {l.qty} {l.unit}
                {l.batch && ` · Batch ${l.batch}`}
              </span>
            </li>
          )
        })}
      </ul>
      {how?.advice && <p className="mt-4 text-sm">{how.advice}</p>}
    </PrintSheet>
  )
}

const PAGE = 20

function GivenList({ given, base, onPrint }: { given: Given[]; base: string; onPrint: (g: Given) => void }) {
  const [query, setQuery] = useState("")
  const [count, setCount] = useState(PAGE)
  const words = query.trim().toLowerCase().split(/\s+/)
  const found = given.filter((g) => {
    const patient = getPatient(g.patientId)
    const text = `${patient?.name} ${patient?.phone} ${patient?.uhid} ${g.billNumber ?? ""} ${g.lines.map((l) => `${l.name} ${l.batch}`).join(" ")}`.toLowerCase()
    return words.every((w) => text.includes(w))
  })
  return (
    <>
      <SearchBox label="Search patient, medicine or batch" value={query} onChange={setQuery} />
      {found.length ? (
        <ul className="-mx-2 max-h-[30rem] divide-y overflow-y-auto px-2">
          {found.slice(0, count).map((g) => {
            const patient = getPatient(g.patientId)
            return (
              <li key={g.id} className="flex items-start gap-3 py-2.5 first:pt-0">
                {patient && <PatientAvatar patient={patient} className="size-9 max-sm:hidden" />}
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                    <Link href={`${base}/patients/${g.patientId}`} className={cn("rounded font-semibold hover:underline", FOCUS)}>
                      {patientName(g.patientId)}
                    </Link>
                    <span className="text-xs text-muted-foreground">{[dayName(g.date), !g.rxId && "Counter sale", g.byId && `by ${staffName(g.byId)}`, g.billNumber].filter(Boolean).join(" · ")}</span>
                  </p>
                  <ul className="flex flex-wrap gap-1.5">
                    {g.lines.map((l) => (
                      <li key={l.name} className="rounded-lg bg-muted/70 px-2 py-1 text-xs">
                        <b className="font-semibold tabular-nums">{l.qty}</b> {l.unit} <span className="font-medium">{l.name}</span>
                        {l.batch && <span className="text-muted-foreground"> · {l.batch}</span>}
                      </li>
                    ))}
                  </ul>
                  {g.later.length > 0 && <p className="text-xs text-amber-700 dark:text-amber-400">Still to give: {g.later.join(", ")}</p>}
                </div>
                <Button variant="ghost" size="icon-sm" title="Print dosage labels" aria-label={`Print labels for ${patientName(g.patientId)}`} onClick={() => onPrint(g)}>
                  <Printer />
                </Button>
              </li>
            )
          })}
          {found.length > count && (
            <li className="pt-3 text-center">
              <Button variant="outline" size="sm" onClick={() => setCount(count + PAGE)}>
                Show more ({formatNumber(found.length - count)} left)
              </Button>
            </li>
          )}
        </ul>
      ) : (
        <Nothing>{query ? "Nothing found" : "Nothing was given in these days"}</Nothing>
      )}
    </>
  )
}

const copyOrder = (items: InventoryItem[]) => {
  const suppliers = Map.groupBy(items, (i) => i.supplier || "No supplier")
  const text = [...suppliers].map(([name, list]) => `${name}\n${list.map((i) => `- ${i.name}: ${toOrder(i)} ${i.unit} (${branchName(i.branchId)})`).join("\n")}`).join("\n\n")
  navigator.clipboard.writeText(text).then(
    () => toast.success("Order list copied", { description: "Paste it in WhatsApp or an email to the supplier" }),
    () => toast.error("Could not copy the list")
  )
}

export function PharmacyDashboard({ base }: { base: string }) {
  const { branch, setBranch, home } = useBranch()
  const { invoices } = useClinicRecords()
  const { inventory } = useClinicSetup()
  const { waiting: allWaiting, given: allGiven, prescriptions } = usePharmacy()
  const moves = useMoves()

  const [range, setRange] = useState(START)
  /** The period to go back to after opening a single day. */
  const [cameFrom, setCameFrom] = useState<DateRangeValue | null>(null)
  const [level, setLevel] = useState<Level>("All")
  const [medicine, setMedicine] = useState<string>()
  const [open, setOpen] = useState<Open | null>(null)
  const [printing, setPrinting] = useState<Given | null>(null)
  const close = () => setOpen(null)
  const [donePrinting] = useState(() => () => setPrinting(null))

  const items = useMemo(() => inBranch(inventory, branch).filter((i) => typeOf(i.category) === "Drugs").sort((a, b) => a.name.localeCompare(b.name)), [inventory, branch])
  const waiting = allWaiting.filter((w) => inFilter(w.branchId, branch))
  const branchGiven = useMemo(() => inBranch(allGiven, branch), [allGiven, branch])
  const given = useMemo(() => branchGiven.filter((g) => g.date >= range.from && g.date <= range.to), [branchGiven, range])
  // Only bills matter here; the rest of the main dashboard's sums stay empty.
  const board = useMemo(
    () => buildDashboard({ invoices, appointments: [], patients: [], feedback: [], packages: [], inventory: [], loyalty: [], leaves: [], rooms: [], targets: [] }, { branch, ...range }),
    [invoices, branch, range]
  )

  /** Packs that left the shelf per day: given to patients in 30 days, used in the clinic in 14. */
  const useOf = useMemo(() => {
    const perDay = new Map<string, number>()
    const add = (key: string, n: number) => perDay.set(key, (perDay.get(key) ?? 0) + n)
    for (const g of branchGiven) if (g.date > addDays(TODAY, -30)) for (const l of g.lines) add(`${l.name}:${g.branchId}`, l.qty / 30)
    const names = new Map(items.map((i) => [i.id, i.name]))
    for (const m of moves) if (m.type === "Used in clinic" && m.date > addDays(TODAY, -14)) add(`${names.get(m.itemId)}:${m.branchId}`, -m.qty / 14)
    return perDay
  }, [branchGiven, moves, items])
  const lasts = (i: InventoryItem) => {
    const n = useOf.get(`${i.name}:${i.branchId}`)
    const left = availableStock(i, TODAY)
    return n && left ? Math.floor(left / n) : null
  }

  const pace = (i: InventoryItem) => useOf.get(`${i.name}:${i.branchId}`) ?? 0
  // Finished ones first, the most used on top; then by how soon they finish.
  const urgent = items.toSorted((a, b) => Number(!!availableStock(a, TODAY)) - Number(!!availableStock(b, TODAY)) || (availableStock(a, TODAY) ? (lasts(a) ?? Infinity) - (lasts(b) ?? Infinity) || 0 : pace(b) - pace(a)))
  const several = isSeveral(branch)
  const low = items.filter(LEVELS.Low.match)
  const out = items.filter(LEVELS.Out.match)
  const toBuy = [...out, ...low]
  const batches = items.flatMap((item) => item.batches.filter((b) => b.qty > 0 && (isExpired(b, TODAY) || expiresSoon(b))).map((batch) => ({ item, batch }))).sort((a, b) => a.batch.expiry.localeCompare(b.batch.expiry))
  const expired = batches.filter((b) => isExpired(b.batch, TODAY))
  const expiring = batches.filter((b) => !isExpired(b.batch, TODAY))
  const worth = (list: typeof batches) => list.reduce((n, { batch }) => n + batch.qty * batch.cost, 0)
  const inMonths = [0, 1, 2].map((m) => expiring.filter(({ batch }) => batch.expiry >= addDays(TODAY, m * 30) && (m === 2 || batch.expiry < addDays(TODAY, (m + 1) * 30))).reduce((n, { batch }) => n + batch.qty, 0))
  const next = items.flatMap((i) => (lasts(i) === null ? [] : [{ item: i, days: lasts(i)! }])).sort((a, b) => a.days - b.days).slice(0, 7)
  const stockValue = items.reduce((n, i) => n + i.batches.reduce((s, b) => s + (isExpired(b, TODAY) ? 0 : b.qty * b.cost), 0), 0)

  const days = board.days
  const perDate = new Map<string, number>()
  for (const g of given) perDate.set(g.date, (perDate.get(g.date) ?? 0) + 1)
  const givenByDay = Array.from({ length: days }, (_, i) => perDate.get(addDays(range.from, i)) ?? 0)
  const givenToday = branchGiven.filter((g) => g.date === TODAY).length
  const sales = board.metrics.products
  const missing = waiting.filter((w) => w.medicines.some((m) => { const i = itemFor(m.name, items.filter((x) => x.branchId === w.branchId)); return !i || !availableStock(i, TODAY) })).length

  const popular = useMemo(() => {
    const sums = new Map<string, { packs: number; patients: Set<string> }>()
    for (const g of given)
      for (const l of g.lines) {
        const s = sums.get(l.name) ?? { packs: 0, patients: new Set<string>() }
        s.packs += l.qty
        s.patients.add(g.patientId)
        sums.set(l.name, s)
      }
    return [...sums].map(([name, s]) => ({ id: name, label: name, value: s.patients.size, detail: `${formatNumber(s.packs)} packs` })).sort((a, b) => b.value - a.value).slice(0, 9)
  }, [given])
  const chosenMedicine = popular.some((p) => p.id === medicine) ? medicine : undefined

  const ofDrugs = new Map(items.map((i) => [stockKey(i), i]))
  const movements = moves.flatMap((m) => {
    const item = ofDrugs.get(`${m.itemId}:${m.branchId}`)
    return item && m.date >= range.from && m.date <= range.to ? [{ ...m, item }] : []
  })

  const openLevel = (l: Level) => {
    setLevel(l)
    show("shelf")
  }
  const openDay = (date: string) => {
    setCameFrom((c) => c ?? range)
    setRange({ from: date, to: date })
  }
  const selected = open && "key" in open && open.key ? inventory.find((i) => stockKey(i) === open.key) : undefined
  const share = (n: number) => (items.length ? n / items.length : 0)

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <h1 className="sr-only">Pharmacy</h1>
      <div className="z-10 -my-2 flex flex-wrap items-center gap-2 rounded-b-2xl bg-background py-2 md:sticky md:top-14">
        <DateRangeFilter
          value={range}
          onChange={(value) => {
            setCameFrom(null)
            setRange(value)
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
        <p className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground max-lg:hidden">Stock and waiting patients are always as of now</p>
        <Button variant="outline" size="sm" className="text-[13px]!" onClick={() => setOpen({ kind: "in" })}>
          <PackagePlus /> Add stock
        </Button>
        <Button size="sm" className="text-[13px]!" onClick={() => setOpen({ kind: "give" })}>
          <HandCoins /> Counter sale
        </Button>
      </div>

      <div role="group" aria-label="Main numbers" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <NumberCard icon={ClipboardList} light="#257de0" dark="#338ced" label="Waiting for medicines" value={waiting.length} picture={waiting.length + givenToday > 0 && <Ring share={givenToday / (waiting.length + givenToday)} />} words={`${givenToday} ${some(givenToday, "patient")} given medicines today`} title="Prescriptions still to be given" onClick={() => show("waiting")} />
        <NumberCard icon={ClipboardCheck} light="#6a4ce2" dark="#9887ef" label="Prescriptions given" value={formatNumber(given.length)} picture={<Columns values={givenByDay} />} words={days === 1 ? "On this day" : `${perDay(given.length / days)} a day on average`} title="Who got which medicine" onClick={() => show("given")} />
        <NumberCard icon={IndianRupee} light="#ee7fac" dark="#e24d8b" label="Product sales" value={showMetric("products", sales.value)} picture={<Wave values={board.trend.map((d) => d.products ?? 0)} />} words={days === 1 ? `Next to the ${board.chartDays - 1} days before` : `${formatINRCompact(Math.round((sales.value ?? 0) / days))} a day on average`} title="Medicines and products on bills, before GST" badge={<ChangeBadge change={sales.change} good={1} />} onClick={() => show("sales")} />
        <NumberCard icon={Warehouse} light="#00b894" dark="#00a888" label="Stock value" value={formatINRCompact(stockValue)} picture={<Ring share={share(items.length - out.length)} />} words={`${items.length - out.length} of ${items.length} medicines available`} title="Usable stock, at purchase price" onClick={() => openLevel("All")} />
        <NumberCard icon={TriangleAlert} light="#f2a600" dark="#d28e05" label="Running low" value={low.length} picture={<PartBar share={share(low.length)} />} words="At or below the reorder level" on={level === "Low"} onClick={() => openLevel("Low")} />
        <NumberCard icon={CircleSlash} light="#ec4647" dark="#eb6263" label="Finished" value={out.length} picture={<Filled icon={Pill} count={10} lit={share(out.length) * 10} className="size-3 sm:size-[18px]" />} words={missing ? `${missing} waiting ${some(missing, "patient")} ${missing === 1 ? "needs" : "need"} a medicine we do not have` : "No waiting patient needs these"} on={level === "Out"} onClick={() => openLevel("Out")} />
        <NumberCard icon={CalendarClock} light="#f47230" dark="#e76624" label="Expiring soon" value={expiring.length} picture={expiring.length > 0 && <Columns values={inMonths} />} words={expiring.length ? `Batches within 90 days, worth ${formatINRCompact(worth(expiring))}` : "Nothing expires in 90 days"} on={level === "Soon"} onClick={() => openLevel("Soon")} />
        <NumberCard icon={CalendarX2} light="#8a5a44" dark="#c08a70" label="Expired" value={expired.length} picture={expired.length > 0 && <PartBar share={share(expired.length)} />} words={expired.length ? `Batches to remove, worth ${formatINRCompact(worth(expired))}` : "No expired stock on the shelf"} on={level === "Expired"} onClick={() => openLevel("Expired")} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Tile id="waiting" icon={ClipboardList} title="Waiting for medicines" note={`${waiting.length} ${some(waiting.length, "prescription")}, newest first. Red: not on the shelf`} className={cn("xl:col-span-8", ANCHOR)}>
          <Queue waiting={waiting} inventory={inventory} base={base} onGive={(w) => setOpen({ kind: "give", waiting: w })} />
        </Tile>
        <Tile icon={Hourglass} tone="amber" title="Will finish first" note="Days left at the usual pace" className="xl:col-span-4">
          {next.length ? (
            <ul className="-m-2 flex flex-1 flex-col justify-between gap-1">
              {next.map(({ item, days: left }) => (
                <li key={stockKey(item)}>
                  <button type="button" onClick={() => setOpen({ kind: "details", key: stockKey(item) })} className={cn("flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left hover:bg-muted", FOCUS)}>
                    <ItemIcon category={item.category} />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate text-sm font-medium">{item.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {availableStock(item, TODAY)} {item.unit} left{several && ` · ${branchName(item.branchId)}`}
                      </span>
                    </span>
                    <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums", left <= 7 ? "bg-rose-500/12 text-rose-700 dark:text-rose-400" : left <= 21 ? "bg-amber-500/15 text-amber-800 dark:text-amber-400" : "bg-muted")}>
                      {left > 90 ? "90+ days" : `${left} ${some(left, "day")}`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Nothing>Nothing was used lately</Nothing>
          )}
        </Tile>
      </div>

      <Part title="Medicine stock" note="As of now">
        <Tile id="shelf" icon={Pill} tone="teal" title="On the shelf" note="Click a medicine for its batches. Gloves, kits and equipment are in Inventory" href={`${base}/inventory`} className={cn("md:col-span-2 xl:col-span-12", ANCHOR)}>
          <Shelf items={urgent} allHref={`${base}/inventory`} level={level} onLevel={setLevel} lasts={lasts} severalBranches={several} onOpen={setOpen} />
        </Tile>
        <Tile icon={ShoppingCart} tone="rose" title="To order" note={toBuy.length ? `About ${formatINRCompact(toBuy.reduce((n, i) => n + toOrder(i) * i.unitCost, 0))} at the last purchase price` : undefined} className="xl:col-span-6">
          {toBuy.length ? (
            <>
              <ul className="-mx-2 max-h-80 overflow-y-auto">
                {toBuy.map((i) => {
                  const left = availableStock(i, TODAY)
                  return (
                    <li key={stockKey(i)} className="flex items-center gap-3 px-2 py-1.5">
                      <ItemIcon category={i.category} />
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block truncate text-sm font-medium">{i.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          <span className={cn("font-medium", left ? "text-amber-700 dark:text-amber-400" : "text-rose-700 dark:text-rose-400")}>{left ? `${left} left` : "Finished"}</span> · {i.supplier}
                          {several && ` · ${branchName(i.branchId)}`}
                        </span>
                      </span>
                      <span className="shrink-0 text-right text-sm font-semibold tabular-nums">
                        {toOrder(i)} <span className="text-xs font-normal text-muted-foreground">{i.unit}</span>
                      </span>
                      <Button variant="ghost" size="icon-sm" className="bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground" title="It came in: add stock" aria-label={`Add stock of ${i.name}`} onClick={() => setOpen({ kind: "in", key: stockKey(i) })}>
                        <PackagePlus />
                      </Button>
                    </li>
                  )
                })}
              </ul>
              <Button variant="outline" size="sm" className="mt-auto text-[13px]!" onClick={() => copyOrder(toBuy)}>
                <Copy /> Copy order list
              </Button>
            </>
          ) : (
            <Nothing>Enough of everything</Nothing>
          )}
        </Tile>
        <Tile icon={CalendarX2} tone="amber" title="Expired and expiring" note="Batches to remove now, and those ending in 90 days" className="xl:col-span-6">
          {batches.length ? (
            <ul className="-mx-2 max-h-96 overflow-y-auto">
              {batches.map(({ item, batch }) => {
                const old = isExpired(batch, TODAY)
                return (
                  <li key={`${stockKey(item)}${batch.no}${batch.expiry}`} className="flex items-center gap-3 px-2 py-1.5">
                    <ItemIcon category={item.category} />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate text-sm font-medium">{item.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        <span className={cn("font-medium", old ? "text-rose-700 dark:text-rose-400" : "text-amber-700 dark:text-amber-400")}>
                          {old ? "Expired" : "Expires"} {fromToday(batch.expiry)}
                        </span>{" "}
                        · {batch.qty} {item.unit} · batch {batch.no || "–"}
                        {several && ` · ${branchName(item.branchId)}`}
                      </span>
                    </span>
                    <Button variant="outline" size="sm" className="w-18 text-xs!" onClick={() => setOpen({ kind: "out", key: stockKey(item), type: old ? "Expired" : "Returned to supplier" })}>
                      {old ? "Remove" : "Return"}
                    </Button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <Nothing>Nothing expires in 90 days</Nothing>
          )}
        </Tile>
      </Part>

      <Part title="Given to patients" note={`${formatDateShort(range.from)} to ${formatDateShort(range.to)}`}>
        <Tile id="given" icon={UserRoundCheck} tone="violet" title="Who got which medicine" note={chosenMedicine ? `Only ${chosenMedicine}` : "With quantity and batch number, newest first"} className={cn("md:col-span-2 xl:col-span-8", ANCHOR)}>
          <GivenList key={`${range.from}${range.to}${branch}${chosenMedicine}`} given={chosenMedicine ? given.filter((g) => g.lines.some((l) => l.name === chosenMedicine)) : given} base={base} onPrint={setPrinting} />
        </Tile>
        <Tile icon={Trophy} tone="amber" title="Most given" note="Patients who got it. Click to see who" className="md:col-span-2 xl:col-span-4">
          {popular.length ? <BarRows label="Filter by medicine" rows={popular} chosen={(id) => (chosenMedicine ? id === chosenMedicine : undefined)} onChoose={(id) => setMedicine(chosenMedicine === id ? undefined : id)} format={formatNumber} /> : <Nothing>Nothing was given in these days</Nothing>}
        </Tile>
      </Part>

      <Part title="Sales and stock movement">
        <Tile id="sales" icon={ChartColumn} title="Product sales by day" note="Medicines and products on bills, before GST. Click a day to open it." href={`${base}/billing`} className={cn("md:col-span-2 xl:col-span-8", ANCHOR)}>
          <MetricChart board={board} metric="products" from={range.from} onDay={openDay} />
        </Tile>
        <Tile icon={ArrowLeftRight} tone="sky" title="Stock in and out" note="Added, sold, used in clinic or removed" href={`${base}/inventory`} className="md:col-span-2 xl:col-span-4">
          {movements.length ? (
            <ul className="-mx-2 max-h-[28rem] overflow-y-auto">
              {movements.slice(0, 40).map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-2 py-1.5">
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", m.qty > 0 ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-muted text-muted-foreground")}>{m.qty > 0 ? <PackageCheck className="size-4" aria-hidden /> : <PackageMinus className="size-4" aria-hidden />}</span>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block truncate text-sm font-medium">{m.item.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{[dayName(m.date), m.type, m.details].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className={cn("shrink-0 text-sm font-semibold tabular-nums", m.qty > 0 && "text-emerald-700 dark:text-emerald-400")}>{signed(m.qty)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Nothing>No movement in these days</Nothing>
          )}
        </Tile>
      </Part>

      {open?.kind === "give" && <GiveDialog waiting={open.waiting} onClose={close} onPrint={setPrinting} />}
      {open?.kind === "in" && <StockInDialog item={selected} onClose={close} />}
      {open?.kind === "out" && <StockOutDialog item={selected} type={open.type} onClose={close} />}
      {open?.kind === "details" && selected && (
        <ItemDetails item={selected} moves={moves.filter((m) => m.itemId === selected.id && m.branchId === selected.branchId)} onClose={close} onEdit={() => setOpen({ kind: "edit", key: open.key })} onIn={() => setOpen({ kind: "in", key: open.key })} onOut={() => setOpen({ kind: "out", key: open.key!, type: "Used in clinic" })} />
      )}
      {open?.kind === "edit" && selected && <ItemDialog item={selected} onClose={close} onSaved={close} />}
      {printing && <Labels given={printing} how={prescriptions.find((rx) => rx.id === printing.rxId)} onDone={donePrinting} />}
    </div>
  )
}
