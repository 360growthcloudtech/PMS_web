"use client"

import Link from "next/link"
import { useEffect, useMemo, useRef, useState } from "react"
import type { ColDef, GridOptions, ICellRendererParams } from "ag-grid-community"
import { Activity, Coins, Crown, Eye, Gem, Gift, Medal, Minus, Plus, Sparkles, TrendingUp, Trophy, Users, UserRoundPen, X } from "lucide-react"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, PATIENT_ID_COLUMN, PatientCell, StatusCell } from "@/components/grid-cells"
import { PointsDialog, type PointsChange } from "@/components/modules/admin/points-dialog"
import { PatientAvatar } from "@/components/patient-avatar"
import { Button } from "@/components/ui/button"
import { useClinicRecords } from "@/components/use-clinic-records"
import { usePatients } from "@/components/use-patients"
import { BigButton, OneScreen, Pane, StatStrip, type Stat } from "@/components/workbench"
import { addDays, inBranch, loyaltyLedger, staffName, TODAY } from "@/lib/data"
import { formatINR, formatNumber } from "@/lib/format"
import { TIERS, tierFor } from "@/lib/loyalty"
import type { LoyaltyTxn, Patient } from "@/lib/types"
import { cn } from "@/lib/utils"

const TIER_LOOK: Record<string, { icon: typeof Medal; chip: string; bar: string }> = {
  Silver: { icon: Medal, chip: "bg-slate-500/15 text-slate-600 dark:text-slate-300", bar: "bg-slate-400" },
  Gold: { icon: Crown, chip: "bg-amber-500/15 text-amber-600 dark:text-amber-300", bar: "bg-amber-400" },
  Platinum: { icon: Gem, chip: "bg-violet-500/15 text-violet-600 dark:text-violet-300", bar: "bg-violet-500" },
}
const RANKS = ["bg-linear-to-br from-amber-300 to-amber-500 text-amber-950", "bg-linear-to-br from-slate-200 to-slate-400 text-slate-800", "bg-linear-to-br from-orange-300 to-orange-500 text-orange-950"]

/** How far a balance is on the way to the next level. */
const progressOf = (points: number) => {
  const { tier, next } = tierFor(points)
  return { tier, next, pct: next ? ((points - tier.min) / (next.min - tier.min)) * 100 : 100 }
}

type View = "members" | "activity" | "earned" | "used" | "staff"
const MATCH: Record<Exclude<View, "members">, (l: LoyaltyTxn) => boolean> = {
  activity: () => true,
  earned: (l) => l.type === "Earned",
  used: (l) => l.type === "Redeemed",
  staff: (l) => l.type === "Adjusted" || l.type === "Bonus",
}

/** A number that runs to its new value. */
function CountUp({ value }: { value: number }) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    const start = from.current
    if (start === value) return
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const began = performance.now()
    let frame = requestAnimationFrame(function step(now) {
      const t = still ? 1 : Math.min(1, Math.max(0, (now - began) / 700))
      from.current = Math.round(start + (value - start) * (1 - (1 - t) ** 3))
      setShown(from.current)
      if (t < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <>{formatNumber(shown)}</>
}

function TierChip({ points }: { points: number }) {
  const { tier } = tierFor(points)
  const { icon: Icon, chip } = TIER_LOOK[tier.name]
  return (
    <span className={cn("inline-flex h-6 items-center gap-1 rounded-full px-2 text-xs leading-none font-medium", chip)}>
      <Icon className="size-3.5" aria-hidden /> {tier.name}
    </span>
  )
}

function LevelCell({ data }: ICellRendererParams<Patient>) {
  if (!data) return null
  const { tier, next, pct } = progressOf(data.loyaltyPoints)
  return (
    <div className="flex h-full items-center gap-2.5 leading-tight">
      <TierChip points={data.loyaltyPoints} />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <div className={cn("h-full rounded-full transition-[width] duration-700", TIER_LOOK[tier.name].bar)} style={{ width: `${pct}%` }} />
        </div>
        <p className="truncate text-[11px] text-muted-foreground">{next ? `${formatNumber(next.min - data.loyaltyPoints)} to ${next.name}` : "Highest level"}</p>
      </div>
    </div>
  )
}

const POINTS_CLASS = (p: { value: number }) => cn("font-semibold tabular-nums", p.value < 0 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400")

const LEDGER_COLUMNS: ColDef<LoyaltyTxn>[] = [
  { field: "date", valueFormatter: dateFormatter, minWidth: 110 },
  { ...(PATIENT_ID_COLUMN as ColDef<LoyaltyTxn>), minWidth: 190, flex: 1.5 },
  { field: "type", cellRenderer: StatusCell, minWidth: 105 },
  { field: "points", minWidth: 85, cellClass: POINTS_CLASS, valueFormatter: (p) => (p.value > 0 ? `+${formatNumber(p.value)}` : formatNumber(p.value)) },
  { field: "reference", headerName: "Bill or reason", minWidth: 180, flex: 1.4, valueGetter: (p) => p.data && (p.data.byId ? `${p.data.reference} · by ${staffName(p.data.byId)}` : p.data.reference), tooltipValueGetter: (p) => p.value },
  { field: "balance", headerName: "Balance", minWidth: 90, valueFormatter: (p) => formatNumber(p.value) },
]
const LEDGER_GRID: GridOptions<LoyaltyTxn> = { rowHeight: 46, headerHeight: 36, getRowId: (p) => p.data.id, defaultColDef: { sortable: true, resizable: true, flex: 1, minWidth: 90 } }
const MEMBER_GRID: GridOptions<Patient> = { rowHeight: 54, headerHeight: 36, getRowId: (p) => p.data.id, defaultColDef: { sortable: true, resizable: true, flex: 1, minWidth: 90, cellStyle: { lineHeight: "52px" } } }

export function LoyaltyModule({ base = "/super-admin" }: { base?: string }) {
  const { branch } = useBranch()
  const allPatients = usePatients()
  const { loyalty } = useClinicRecords()
  const [view, setView] = useState<View>("members")
  const [level, setLevel] = useState<string | null>(null)
  const [dialog, setDialog] = useState<{ patientId?: string; change?: PointsChange } | null>(null)

  const members = useMemo(() => inBranch(allPatients, branch), [allPatients, branch])
  const ranked = useMemo(() => [...members].sort((a, b) => b.loyaltyPoints - a.loyaltyPoints), [members])
  const shownMembers = useMemo(() => (level ? ranked.filter((p) => tierFor(p.loyaltyPoints).tier.name === level) : ranked), [ranked, level])

  /** Last 30 days, newest first. */
  const activity = useMemo(() => {
    const left = new Map(members.map((p) => [p.id, p.loyaltyPoints]))
    const since = addDays(TODAY, -30)
    return [...loyaltyLedger, ...loyalty].reverse().flatMap((l) => {
      const balance = left.get(l.patientId)
      if (balance === undefined) return []
      // Counted back from today's balance, so every row adds up whatever order entries were made in.
      left.set(l.patientId, balance - l.points)
      return l.date >= since ? [{ ...l, balance }] : []
    })
  }, [members, loyalty])
  const shownActivity = useMemo(() => (view === "members" ? [] : activity.filter(MATCH[view])), [activity, view])

  const sum = (v: Exclude<View, "members">) => activity.filter(MATCH[v]).reduce((s, l) => s + l.points, 0)
  const earned = sum("earned")
  const used = -sum("used")
  const staff = sum("staff")
  const outstanding = members.reduce((s, p) => s + p.loyaltyPoints, 0)
  const usedPct = earned ? Math.round((used / earned) * 100) : 0

  const stats: Stat<View>[] = [
    { id: "members", label: "Patients", value: formatNumber(members.length), hint: "Everyone's balance; add or remove points here", icon: Users, tone: "blue" },
    { id: "activity", label: "Changes in 30 days", value: formatNumber(activity.length), hint: "Every time points moved in the last 30 days", icon: Activity, tone: "teal" },
    { id: "earned", label: "Earned in 30 days", value: `+${formatNumber(earned)}`, hint: "Points earned on bills", icon: TrendingUp, tone: "emerald" },
    { id: "used", label: "Used in 30 days", value: formatNumber(used), hint: "Points used to pay bills", icon: Gift, tone: "sky" },
    { id: "staff", label: "Bonus and staff changes", value: `${staff > 0 ? "+" : ""}${formatNumber(staff)}`, hint: "Bonuses, and points added or removed by staff in 30 days", icon: UserRoundPen, tone: "violet" },
  ]

  const memberColumns = useMemo<ColDef<Patient>[]>(
    () => [
      { field: "name", headerName: "Patient", cellRenderer: PatientCell, minWidth: 200, flex: 1.4, getQuickFilterText: (p) => `${p.data.name} ${p.data.uhid} ${p.data.phone.replace(/\D/g, "")}` },
      { field: "phone", headerName: "Mobile", minWidth: 145 },
      { colId: "level", headerName: "Level", valueGetter: (p) => p.data && tierFor(p.data.loyaltyPoints).tier.name, cellRenderer: LevelCell, minWidth: 210, flex: 1.5, sortable: false },
      { field: "loyaltyPoints", headerName: "Points", minWidth: 95, cellClass: "font-semibold tabular-nums", valueFormatter: (p) => formatNumber(p.value), enableCellChangeFlash: true, headerTooltip: "1 point = ₹1 off a bill" },
      {
        colId: "view",
        headerName: "Change",
        pinned: "right",
        width: 124,
        minWidth: 124,
        flex: 0,
        sortable: false,
        resizable: false,
        cellRenderer: ({ data }: ICellRendererParams<Patient>) =>
          data && (
            <div className="flex h-full items-center gap-1.5">
              <Button variant="ghost" size="icon-sm" className="bg-emerald-500/10 text-emerald-700 hover:bg-emerald-600 hover:text-white dark:text-emerald-300" title="Add points" aria-label={`Add points to ${data.name}`} onClick={() => setDialog({ patientId: data.id, change: "add" })}>
                <Plus />
              </Button>
              <Button variant="ghost" size="icon-sm" className="bg-rose-500/10 text-rose-700 hover:bg-rose-600 hover:text-white dark:text-rose-300" title="Remove points" aria-label={`Remove points from ${data.name}`} disabled={!data.loyaltyPoints} onClick={() => setDialog({ patientId: data.id, change: "remove" })}>
                <Minus />
              </Button>
              <Button asChild variant="ghost" size="icon-sm" className="bg-muted" title="Open points history">
                <Link href={`${base}/patients/${data.id}?tab=loyalty`} prefetch={false} aria-label={`Points history of ${data.name}`}>
                  <Eye />
                </Link>
              </Button>
            </div>
          ),
      },
    ],
    [base]
  )

  return (
    <OneScreen title="Loyalty points">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <StatStrip label="Show" value={view} onChange={setView} stats={stats} />
        <BigButton main icon={Coins} onClick={() => setDialog({})}>
          Add or remove points
        </BigButton>
      </div>
      <div className="flex min-h-0 flex-1 gap-3 max-lg:flex-col">
        {view === "members" ? (
          <DataGrid
            key="members"
            fill
            className="min-w-0"
            rowData={shownMembers}
            columnDefs={memberColumns}
            gridOptions={MEMBER_GRID}
            exportName="loyalty-balances"
            searchPlaceholder="Search name, UHID, mobile…"
            onRowClicked={(p) => setDialog({ patientId: p.id })}
            toolbar={
              level && (
                <Button variant="outline" size="sm" onClick={() => setLevel(null)}>
                  {level} only <X aria-label="Show all levels" />
                </Button>
              )
            }
          />
        ) : (
          <DataGrid key="activity" fill className="min-w-0" rowData={shownActivity} columnDefs={LEDGER_COLUMNS} gridOptions={LEDGER_GRID} exportName="loyalty-ledger" searchPlaceholder="Search patient, bill, reason…" onRowClicked={(l) => setDialog({ patientId: l.patientId })} />
        )}

        <aside className="flex shrink-0 flex-col gap-3 lg:w-[300px] lg:overflow-y-auto">
          <section className="relative shrink-0 overflow-hidden rounded-2xl bg-linear-to-br from-primary to-sidebar p-4 text-white shadow-sm">
            <Sparkles className="absolute -top-3 -right-3 size-24 text-white/10" aria-hidden />
            <p className="text-xs text-white/75">Points patients can still use</p>
            <p className="mt-0.5 text-3xl font-semibold tracking-tight tabular-nums">
              <CountUp value={outstanding} />
            </p>
            <p className="text-xs text-white/75">Worth {formatINR(outstanding)} off future bills</p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-chart-3 transition-[width] duration-700" style={{ width: `${Math.min(100, usedPct)}%` }} />
            </div>
            <p className="mt-1.5 text-xs text-white/75">
              <b className="font-semibold text-white">{usedPct}</b> used for every 100 earned, last 30 days
            </p>
          </section>

          <Pane icon={Crown} tone="amber" title="Levels" note="1 point = ₹1 · expire after 12 months" className="shrink-0" bodyClassName="space-y-1 p-1.5">
            {TIERS.map((t) => {
              const { icon: Icon, chip } = TIER_LOOK[t.name]
              const count = members.filter((p) => tierFor(p.loyaltyPoints).tier === t).length
              const on = view === "members" && level === t.name
              return (
                <button
                  key={t.name}
                  type="button"
                  aria-pressed={on}
                  title={`Show ${t.name} patients`}
                  onClick={() => {
                    setLevel(on ? null : t.name)
                    setView("members")
                  }}
                  className={cn("flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring", on && "bg-primary/10 ring-1 ring-primary/40 ring-inset")}
                >
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", chip)}>
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium">
                      {t.name} <span className="text-xs font-normal text-muted-foreground">{formatNumber(t.min)}+</span>
                    </span>
                    <span className="block text-xs text-muted-foreground">{t.perk}</span>
                  </span>
                  <span className="text-sm font-semibold tabular-nums">{formatNumber(count)}</span>
                </button>
              )
            })}
          </Pane>

          <Pane icon={Trophy} tone="violet" title="Top members" note="Most points right now" className="shrink-0" bodyClassName="p-1.5">
            <ol>
              {ranked.slice(0, 5).map((p, i) => (
                <li key={p.id}>
                  <button type="button" title="Change points" onClick={() => setDialog({ patientId: p.id })} className="flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                    <span className={cn("grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-bold tabular-nums", RANKS[i] ?? "bg-muted text-muted-foreground")}>{i + 1}</span>
                    <PatientAvatar patient={p} className="size-8" />
                    <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{p.name}</span>
                    <span className="text-[13px] font-semibold tabular-nums">{formatNumber(p.loyaltyPoints)}</span>
                  </button>
                </li>
              ))}
            </ol>
          </Pane>
        </aside>
      </div>
      {dialog && <PointsDialog patients={members} {...dialog} onClose={() => setDialog(null)} />}
    </OneScreen>
  )
}
