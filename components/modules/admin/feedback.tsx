"use client"

import { useMemo } from "react"
import type { ColDef, ICellRendererParams } from "ag-grid-community"
import { MessageSquareText, Star, ThumbsDown, ThumbsUp } from "lucide-react"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, PatientIdCell, StatusCell } from "@/components/grid-cells"
import { PageHeader, StatCard } from "@/components/page-header"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { branchName, feedback, inBranch, staffName } from "@/lib/data"
import type { Feedback } from "@/lib/types"

function RatingCell({ value }: ICellRendererParams) {
  return (
    <span className="tracking-tight text-amber-500">
      {"★".repeat(value)}
      <span className="text-muted-foreground/30">{"★".repeat(5 - value)}</span>
    </span>
  )
}

export function FeedbackModule() {
  const { branch } = useBranch()
  const rows = useMemo(() => inBranch(feedback, branch), [branch])
  const avg = rows.length ? rows.reduce((s, f) => s + f.rating, 0) / rows.length : 0
  const promoters = rows.filter((f) => f.rating === 5).length
  const detractors = rows.filter((f) => f.rating <= 3).length
  const nps = rows.length ? Math.round(((promoters - detractors) / rows.length) * 100) : 0
  const dist = [5, 4, 3, 2, 1].map((r) => ({ r, n: rows.filter((f) => f.rating === r).length }))

  const cols = useMemo<ColDef<Feedback>[]>(
    () => [
      { field: "date", valueFormatter: dateFormatter, maxWidth: 130 },
      { field: "patientId", headerName: "Patient", cellRenderer: PatientIdCell, minWidth: 200 },
      { field: "rating", cellRenderer: RatingCell, maxWidth: 120 },
      { field: "comment", minWidth: 320, wrapText: true, autoHeight: true },
      { field: "doctorId", headerName: "Doctor", valueFormatter: (p) => staffName(p.value) },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: branch !== "all" },
      { field: "sentToGoogle", headerName: "Google review", valueFormatter: (p) => (p.value ? "Redirected" : "—"), maxWidth: 140 },
      { field: "status", cellRenderer: StatusCell, maxWidth: 120 },
    ],
    [branch]
  )

  return (
    <>
      <PageHeader
        title="Feedback & reviews"
        description="Review requests go out after each visit. 5★ patients are invited to post on Google; low ratings alert the manager."
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Average rating" value={avg.toFixed(2)} icon={Star} tone="warning" hint={`${rows.length} responses`} />
        <StatCard label="Net promoter score" value={nps} icon={ThumbsUp} tone="success" />
        <StatCard label="Sent to Google" value={rows.filter((f) => f.sentToGoogle).length} icon={MessageSquareText} tone="info" />
        <StatCard label="Needs attention" value={rows.filter((f) => f.rating <= 3 && f.status === "New").length} icon={ThumbsDown} tone="danger" />
      </div>
      <div className="grid gap-4 xl:grid-cols-[320px_1fr]">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Rating distribution</CardTitle>
            <CardDescription>Last 30 days</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {dist.map(({ r, n }) => (
              <div key={r} className="flex items-center gap-3 text-sm">
                <span className="w-8">{r}★</span>
                <Progress value={rows.length ? (n / rows.length) * 100 : 0} className="flex-1" />
                <span className="w-8 text-right text-xs text-muted-foreground tabular-nums">{n}</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <DataGrid rowData={rows} columnDefs={cols} height={560} exportName="feedback" searchPlaceholder="Search comments…" />
      </div>
    </>
  )
}
