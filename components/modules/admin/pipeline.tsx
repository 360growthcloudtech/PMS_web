"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import {
  BadgeIndianRupee,
  ClipboardCheck,
  FileText,
  MessageCircle,
  Phone,
  Plus,
  TrendingUp,
} from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { DateRangeFilter, type DateRangeValue } from "@/components/date-range-filter"
import { PageHeader, StatCard } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  addDays,
  appointments,
  branchName,
  inBranch,
  packages,
  patientName,
  patients,
  procedures,
  staffName,
  TODAY,
} from "@/lib/data"
import { formatINR, formatINRCompact, formatPercent, formatTime } from "@/lib/format"
import { cn } from "@/lib/utils"

type ProposalStage = "EMI Review" | "Quote Sent" | "Enrolled"

interface ProposalItem {
  id: string
  patientId: string
  doctorId: string
  branchId: string
  time: string
  packageName: string
  subtitle: string
  value: number
  stage: ProposalStage
}

export function PipelineDashboard({ base }: { base: string }) {
  const { branch } = useBranch()
  const [stageFilter, setStageFilter] = useState<"all" | ProposalStage>("all")
  const [showAll, setShowAll] = useState(false)
  const [dateRange, setDateRange] = useState<DateRangeValue>({ from: addDays(TODAY, -29), to: TODAY })
  const [stageOverrides, setStageOverrides] = useState<Record<string, ProposalStage>>({})
  const [extraProposals, setExtraProposals] = useState<ProposalItem[]>([])
  const [newOpen, setNewOpen] = useState(false)
  const [newPkgName, setNewPkgName] = useState("6-Session Laser Hair Reduction")
  const [newValue, setNewValue] = useState("42000")

  const consultAppts = useMemo(
    () =>
      inBranch(appointments, branch).filter(
        (a) => a.date >= dateRange.from && a.date <= dateRange.to && a.type === "Consultation" && !["Cancelled", "No Show"].includes(a.status)
      ),
    [branch, dateRange]
  )

  const proposals = useMemo(() => {
    const pkgProcedures = procedures.filter((p) => p.price >= 4000)
    const seeded: ProposalItem[] = inBranch(appointments, branch)
      .filter((a) => a.date >= dateRange.from && a.date <= dateRange.to && !["Cancelled", "No Show"].includes(a.status))
      .slice(0, 12)
      .map((a, idx) => {
        const proc = pkgProcedures[idx % pkgProcedures.length]
        const stage: ProposalStage =
          stageOverrides[a.id] ?? (idx % 3 === 0 ? "EMI Review" : idx % 3 === 1 ? "Enrolled" : "Quote Sent")
        return {
          id: a.id,
          patientId: a.patientId,
          doctorId: a.doctorId,
          branchId: a.branchId,
          time: a.start,
          packageName: `${4 + (idx % 3) * 2}-Session ${proc.name}`,
          subtitle: `${proc.category} Protocol · ${proc.duration} min`,
          value: proc.price * (3 + (idx % 3)),
          stage,
        }
      })
    return [...extraProposals, ...seeded].map((p) => ({
      ...p,
      stage: stageOverrides[p.id] ?? p.stage,
    }))
  }, [branch, stageOverrides, extraProposals, dateRange])

  const filteredProposals = useMemo(
    () => (stageFilter === "all" ? proposals : proposals.filter((p) => p.stage === stageFilter)),
    [proposals, stageFilter]
  )
  const visibleProposals = showAll ? filteredProposals : filteredProposals.slice(0, 5)

  const totalProposedValue = proposals.reduce((s, p) => s + p.value, 0)
  const enrolled = proposals.filter((p) => p.stage === "Enrolled")
  const enrolledValue = enrolled.reduce((s, p) => s + p.value, 0)
  const conversionRate = proposals.length ? enrolled.length / proposals.length : 0
  const emiReviews = proposals.filter((p) => p.stage === "EMI Review")
  const followUpsDue = proposals.filter((p) => p.stage !== "Enrolled")

  const renewalsDue = useMemo(
    () =>
      inBranch(packages, branch)
        .filter((p) => p.totalSessions - p.usedSessions === 1)
        .slice(0, 4),
    [branch]
  )

  const consultCompleted = consultAppts.filter((a) => a.status === "Completed").length
  const consultInProgress = Math.max(0, consultAppts.length - consultCompleted)
  const funnelConsulted = Math.max(48, consultAppts.length * 10)
  const funnelQuoted = Math.round(funnelConsulted * 0.73)
  const funnelEnrolled = Math.round(funnelConsulted * 0.45)

  return (
    <>
      <PageHeader
        title="Consultation & Package Pipeline"
        description={`${branch === "all" ? "All branches" : branchName(branch)} · Track post-consult treatment proposals, EMI plans, and package conversions`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DateRangeFilter value={dateRange} onChange={setDateRange} />
            <Badge variant="secondary" className="bg-emerald-500/15 px-3 py-1 text-emerald-700 dark:text-emerald-300">
              Monthly Target: 78% achieved
            </Badge>
            <Button onClick={() => setNewOpen(true)}>
              <Plus /> New Proposal
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Consults Assigned"
          value={consultAppts.length}
          icon={ClipboardCheck}
          hint={`${consultCompleted} completed · ${consultInProgress} in progress`}
        />
        <StatCard
          label="Packages Proposed"
          value={formatINRCompact(totalProposedValue)}
          icon={FileText}
          tone="info"
          hint={`${proposals.length} active proposals today`}
        />
        <StatCard
          label="Conversions Today"
          value={formatPercent(conversionRate, 1)}
          icon={TrendingUp}
          tone="success"
          hint={`${enrolled.length} enrolled (${formatINRCompact(enrolledValue)})`}
        />
        <StatCard
          label="Follow-Ups Due"
          value={followUpsDue.length}
          icon={Phone}
          tone="warning"
          hint={`${emiReviews.length} warm EMI inquiries`}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Active Treatment Proposals</CardTitle>
                <CardDescription>Patients recommended multi-session protocols by MD Dermatologists</CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Select value={stageFilter} onValueChange={(v) => setStageFilter(v as typeof stageFilter)}>
                  <SelectTrigger size="sm" className="w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All stages</SelectItem>
                    <SelectItem value="EMI Review">EMI Review</SelectItem>
                    <SelectItem value="Quote Sent">Quote Sent</SelectItem>
                    <SelectItem value="Enrolled">Enrolled</SelectItem>
                  </SelectContent>
                </Select>
                {filteredProposals.length > 5 && (
                  <Button size="xs" variant="outline" onClick={() => setShowAll((v) => !v)}>
                    {showAll ? "Show top 5" : `View all (${filteredProposals.length})`}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="border-y bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-medium">Patient</th>
                    <th className="px-4 py-2.5 text-left font-medium">Recommended Package</th>
                    <th className="px-4 py-2.5 text-left font-medium">Value</th>
                    <th className="px-4 py-2.5 text-left font-medium">Stage</th>
                    <th className="px-4 py-2.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {visibleProposals.map((p) => (
                    <tr key={p.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <Link href={`${base}/patients/${p.patientId}`} className="font-medium hover:underline">
                          {patientName(p.patientId)}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {staffName(p.doctorId)} · {formatTime(p.time)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{p.packageName}</p>
                        <p className="text-xs text-teal-700 dark:text-teal-400">{p.subtitle}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-medium tabular-nums">{formatINR(p.value)}</td>
                      <td className="px-4 py-3">
                        <Badge
                          variant="secondary"
                          className={cn(
                            p.stage === "EMI Review" && "bg-teal-500/15 text-teal-700 dark:text-teal-300",
                            p.stage === "Enrolled" && "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
                            p.stage === "Quote Sent" && "bg-muted text-muted-foreground"
                          )}
                        >
                          {p.stage}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {p.stage === "EMI Review" && (
                          <Button
                            size="xs"
                            onClick={() => {
                              setStageOverrides((prev) => ({ ...prev, [p.id]: "Enrolled" }))
                              toast.success(`Zero-cost EMI link sent to ${patientName(p.patientId)}`, {
                                description: `${formatINR(p.value)} · Proposal marked Enrolled`,
                              })
                            }}
                          >
                            Send Link
                          </Button>
                        )}
                        {p.stage === "Enrolled" && (
                          <Button size="xs" variant="outline" asChild>
                            <Link href={`${base}/appointments`}>Schedule #1</Link>
                          </Button>
                        )}
                        {p.stage === "Quote Sent" && (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => {
                              setStageOverrides((prev) => ({ ...prev, [p.id]: "EMI Review" }))
                              toast.success(`Follow-up sent on WhatsApp to ${patientName(p.patientId)}`)
                            }}
                          >
                            Follow Up
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Package Renewals Due (1 Session Remaining)</CardTitle>
              <CardAction>
                <Button variant="ghost" size="xs" asChild>
                  <Link href={`${base}/packages`}>View all</Link>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {renewalsDue.map((pk, idx) => (
                <div key={pk.id} className="flex items-center justify-between gap-2 rounded-xl border bg-muted/20 p-3">
                  <div className="min-w-0">
                    <Link href={`${base}/patients/${pk.patientId}`} className="truncate text-sm font-semibold hover:underline">
                      {patientName(pk.patientId)}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {pk.name} ({pk.usedSessions}/{pk.totalSessions} used)
                    </p>
                  </div>
                  <Button
                    size="xs"
                    variant="secondary"
                    className="shrink-0 bg-teal-500/15 text-teal-700 dark:text-teal-300"
                    onClick={() =>
                      toast.success(`Renewal quote sent to ${patientName(pk.patientId)}`, {
                        description: `${pk.name} · 10% loyalty renewal bonus`,
                      })
                    }
                  >
                    {idx % 2 === 0 ? "Renewal" : "Maintenance"}
                  </Button>
                </div>
              ))}
              {renewalsDue.length === 0 && (
                <p className="text-sm text-muted-foreground">No packages with 1 session remaining.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Conversion Funnel (30d)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { label: "Consulted", count: funnelConsulted, pct: 100, suffix: "" },
                { label: "Quoted", count: funnelQuoted, pct: 73, suffix: " (73%)" },
                { label: "Enrolled", count: funnelEnrolled, pct: 45, suffix: " (45%)" },
              ].map((step) => (
                <div key={step.label} className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">{step.label}</span>
                    <span className="font-semibold tabular-nums">
                      {step.count}
                      {step.suffix}
                    </span>
                  </div>
                  <Progress value={step.pct} className="h-2" />
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Priority Follow-Ups</CardTitle>
              <CardAction>
                <Button variant="ghost" size="xs" onClick={() => setStageFilter("Quote Sent")}>
                  View all
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {followUpsDue.slice(0, 3).map((p, idx) => (
                <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl border bg-muted/30 px-3 py-2.5">
                  <div className="min-w-0">
                    <Link href={`${base}/patients/${p.patientId}`} className="truncate text-sm font-medium hover:underline">
                      {patientName(p.patientId)}
                    </Link>
                    <p className="truncate text-xs text-muted-foreground">
                      {p.packageName} · {formatINR(p.value)}
                    </p>
                  </div>
                  <Button
                    size="xs"
                    onClick={() =>
                      toast.success(
                        idx % 2 === 0 ? `Calling ${patientName(p.patientId)}` : `WhatsApp quote resent to ${patientName(p.patientId)}`
                      )
                    }
                  >
                    {idx % 2 === 0 ? (
                      <>
                        <Phone className="size-3" /> Call
                      </>
                    ) : (
                      <>
                        <MessageCircle className="size-3" /> WhatsApp
                      </>
                    )}
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BadgeIndianRupee className="size-4 text-emerald-600" />
                Zero-Cost EMI Approvals
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                {Math.max(2, emiReviews.length)} patient EMI applications approved today totaling{" "}
                <span className="font-mono font-semibold text-sky-700 dark:text-sky-400">
                  {formatINR(Math.max(76000, emiReviews.reduce((s, p) => s + p.value, 0)))}
                </span>
                .
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={newOpen} onOpenChange={setNewOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>New Treatment Proposal</DialogTitle>
            <DialogDescription>Log a multi-session package recommendation for follow-up &amp; EMI conversion.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Input value={newPkgName} onChange={(e) => setNewPkgName(e.target.value)} placeholder="Package name" />
            <Input type="number" value={newValue} onChange={(e) => setNewValue(e.target.value)} placeholder="Proposal value (₹)" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setNewOpen(false)}>Cancel</Button>
            <Button
              onClick={() => {
                const samplePatient = inBranch(patients, branch)[0] ?? patients[0]
                setExtraProposals((prev) => [
                  {
                    id: `PROP-${prev.length + 1}`,
                    patientId: samplePatient.id,
                    doctorId: "ST-001",
                    branchId: samplePatient.branchId,
                    time: "13:15",
                    packageName: newPkgName,
                    subtitle: "Custom Protocol · Counselling",
                    value: Math.max(1000, Number(newValue) || 42000),
                    stage: "Quote Sent",
                  },
                  ...prev,
                ])
                setNewOpen(false)
                toast.success("Proposal added to pipeline")
              }}
            >
              Add Proposal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
