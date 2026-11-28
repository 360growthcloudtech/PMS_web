"use client"

import { useMemo } from "react"
import type { ColDef } from "ag-grid-community"
import { Award, Gift, Sparkles, TrendingUp } from "lucide-react"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, PatientIdCell, StatusCell } from "@/components/grid-cells"
import { PageHeader, StatCard } from "@/components/page-header"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { addDays, getPatient, inBranch, loyaltyLedger, patients, TODAY } from "@/lib/data"
import { formatNumber } from "@/lib/format"
import type { LoyaltyTxn } from "@/lib/types"

const TIERS = [
  { name: "Silver", min: 0, perk: "1 pt per ₹100" },
  { name: "Gold", min: 1000, perk: "1.25× points, priority booking" },
  { name: "Platinum", min: 3000, perk: "1.5× points, free consult every quarter" },
]

export function LoyaltyModule() {
  const { branch } = useBranch()
  const branchPatients = useMemo(() => new Set(inBranch(patients, branch).map((p) => p.id)), [branch])
  const rows = useMemo(
    () => loyaltyLedger.filter((l) => branchPatients.has(l.patientId) && l.date >= addDays(TODAY, -30)).reverse(),
    [branchPatients]
  )
  const earned = rows.filter((r) => r.points > 0).reduce((s, r) => s + r.points, 0)
  const redeemed = -rows.filter((r) => r.points < 0).reduce((s, r) => s + r.points, 0)
  const outstanding = inBranch(patients, branch).reduce((s, p) => s + p.loyaltyPoints, 0)
  const top = [...inBranch(patients, branch)].sort((a, b) => b.loyaltyPoints - a.loyaltyPoints).slice(0, 6)

  const columnDefs = useMemo<ColDef<LoyaltyTxn>[]>(
    () => [
      { field: "date", valueFormatter: dateFormatter, maxWidth: 130 },
      { field: "patientId", headerName: "Patient", cellRenderer: PatientIdCell, minWidth: 210 },
      { field: "type", cellRenderer: StatusCell, maxWidth: 120 },
      {
        field: "points",
        maxWidth: 110,
        cellClass: (p) => (p.value < 0 ? "text-rose-600 font-medium" : "text-emerald-600 font-medium"),
        valueFormatter: (p) => (p.value > 0 ? `+${p.value}` : String(p.value)),
      },
      { field: "reference", minWidth: 200 },
      { field: "balance", headerName: "Balance after", maxWidth: 140 },
    ],
    []
  )

  return (
    <>
      <PageHeader title="Loyalty points" description="Points are earned on every bill and redeemed on later bills, with a full ledger per patient." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Earned (30 days)" value={formatNumber(earned)} icon={TrendingUp} tone="success" />
        <StatCard label="Redeemed (30 days)" value={formatNumber(redeemed)} icon={Gift} tone="info" />
        <StatCard label="Outstanding balance" value={formatNumber(outstanding)} icon={Sparkles} hint={`≈ ₹${formatNumber(outstanding)} liability`} />
        <StatCard label="Redemption rate" value={`${earned ? Math.round((redeemed / earned) * 100) : 0}%`} icon={Award} tone="warning" />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <DataGrid rowData={rows} columnDefs={columnDefs} height={560} exportName="loyalty-ledger" searchPlaceholder="Search ledger…" />
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Programme rules</CardTitle>
              <CardDescription>Configurable by Super Admin</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {TIERS.map((t) => (
                <div key={t.name} className="flex items-center justify-between rounded-lg border p-2.5">
                  <div>
                    <p className="font-medium">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.perk}</p>
                  </div>
                  <span className="text-xs text-muted-foreground">{t.min}+ pts</span>
                </div>
              ))}
              <p className="text-xs text-muted-foreground">1 point = ₹1 on redemption · points expire after 12 months</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Top members</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {top.map((p, i) => (
                <div key={p.id} className="flex items-center justify-between text-sm">
                  <span>
                    <span className="mr-2 text-muted-foreground">{i + 1}.</span>
                    {getPatient(p.id)?.name}
                  </span>
                  <span className="font-mono text-xs">{formatNumber(p.loyaltyPoints)} pts</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}
