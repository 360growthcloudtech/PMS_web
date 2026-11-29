"use client"

import { useMemo, useState } from "react"
import type { ColDef, ICellRendererParams } from "ag-grid-community"
import { KeyRound, Package, PackageCheck, PackageOpen, ShieldCheck, Timer } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, inrFormatter, PatientIdCell, ProgressCell } from "@/components/grid-cells"
import { PageHeader, StatCard } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"
import { addDays, branchName, getPatient, inBranch, packages, patientName, TODAY } from "@/lib/data"
import { formatINRCompact } from "@/lib/format"
import type { PatientPackage } from "@/lib/types"

export function PackagesModule() {
  const { branch } = useBranch()
  const [usedOverrides, setUsedOverrides] = useState<Record<string, number>>({})
  const [selectedPkg, setSelectedPkg] = useState<PatientPackage | null>(null)
  const [otpSent, setOtpSent] = useState(false)
  const [otpValue, setOtpValue] = useState("")

  const rows = useMemo(
    () =>
      inBranch(packages, branch).map((p) => ({
        ...p,
        usedSessions: usedOverrides[p.id] ?? p.usedSessions,
      })),
    [branch, usedOverrides]
  )

  const columnDefs = useMemo<ColDef<PatientPackage>[]>(
    () => [
      { field: "patientId", headerName: "Patient", cellRenderer: PatientIdCell, minWidth: 210, pinned: "left" },
      { field: "name", headerName: "Package", minWidth: 250 },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: branch !== "all" },
      { headerName: "Usage", valueGetter: (p) => (p.data ? p.data.usedSessions / p.data.totalSessions : 0), cellRenderer: ProgressCell, minWidth: 160 },
      { field: "usedSessions", headerName: "Used", maxWidth: 85 },
      { headerName: "Balance", valueGetter: (p) => (p.data ? p.data.totalSessions - p.data.usedSessions : 0), maxWidth: 95, cellClass: "font-medium" },
      { field: "amount", valueFormatter: inrFormatter },
      { field: "purchasedOn", valueFormatter: dateFormatter },
      {
        field: "validTill",
        valueFormatter: dateFormatter,
        cellClass: (p) => (p.value < addDays(TODAY, 30) ? "text-amber-600 font-medium" : ""),
      },
      {
        headerName: "Session close",
        minWidth: 165,
        sortable: false,
        filter: false,
        cellRenderer: ({ data }: ICellRendererParams<PatientPackage>) =>
          data && data.usedSessions < data.totalSessions ? (
            <Button
              size="xs"
              variant="outline"
              onClick={(e) => {
                e.stopPropagation()
                setSelectedPkg(data)
                setOtpSent(false)
                setOtpValue("")
              }}
            >
              <KeyRound className="size-3" /> Close session (OTP)
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">Completed</span>
          ),
      },
    ],
    [branch]
  )

  const balance = rows.reduce((s, p) => s + (p.totalSessions - p.usedSessions), 0)
  const liability = rows.reduce((s, p) => s + (p.amount / p.totalSessions) * (p.totalSessions - p.usedSessions), 0)
  const selectedPatient = selectedPkg ? getPatient(selectedPkg.patientId) : undefined

  return (
    <>
      <PageHeader title="Packages" description="Multi-session packages. Session consumption closes only after client OTP verification." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active packages" value={rows.filter((p) => p.usedSessions < p.totalSessions).length} icon={Package} />
        <StatCard label="Sessions outstanding" value={balance} icon={PackageOpen} tone="info" />
        <StatCard label="Completed packages" value={rows.filter((p) => p.usedSessions === p.totalSessions).length} icon={PackageCheck} tone="success" />
        <StatCard label="Unearned revenue" value={formatINRCompact(Math.round(liability))} icon={Timer} tone="warning" hint="Value of unused sessions" />
      </div>
      <DataGrid rowData={rows} columnDefs={columnDefs} height={560} exportName="packages" searchPlaceholder="Search patient or package…" />

      <Dialog open={!!selectedPkg} onOpenChange={(o) => !o && setSelectedPkg(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-primary" />
              Close Session via Client OTP
            </DialogTitle>
            <DialogDescription>
              {selectedPkg ? `${patientName(selectedPkg.patientId)} · ${selectedPkg.name} (${selectedPkg.totalSessions - selectedPkg.usedSessions} sessions remaining)` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {!otpSent ? (
              <div className="rounded-lg border bg-muted/40 p-3 text-sm">
                <p className="font-medium">Send verification OTP to client</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Session consumption cannot be closed without OTP confirmation from {selectedPatient?.phone ?? "client mobile"}.
                </p>
                <Button
                  size="sm"
                  className="mt-3"
                  onClick={() => {
                    setOtpSent(true)
                    toast.info(`OTP sent to ${selectedPatient?.phone}`, { description: "Demo OTP: 4829" })
                  }}
                >
                  Send OTP to {selectedPatient?.phone}
                </Button>
              </div>
            ) : (
              <div className="space-y-3 text-center">
                <p className="text-xs text-muted-foreground">
                  Enter 4-digit OTP sent to {selectedPatient?.phone}. <span className="font-mono font-semibold text-foreground">Demo OTP: 4829</span>
                </p>
                <div className="flex justify-center">
                  <InputOTP maxLength={4} value={otpValue} onChange={setOtpValue}>
                    <InputOTPGroup>
                      <InputOTPSlot index={0} />
                      <InputOTPSlot index={1} />
                      <InputOTPSlot index={2} />
                      <InputOTPSlot index={3} />
                    </InputOTPGroup>
                  </InputOTP>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedPkg(null)}>
              Cancel
            </Button>
            <Button
              disabled={!otpSent || otpValue.length < 4}
              onClick={() => {
                if (!selectedPkg) return
                if (otpValue !== "4829") {
                  toast.error("Invalid OTP", { description: "Enter demo OTP 4829 to close this session." })
                  return
                }
                const nextUsed = selectedPkg.usedSessions + 1
                setUsedOverrides((prev) => ({ ...prev, [selectedPkg.id]: nextUsed }))
                toast.success("Session closed after OTP verification", {
                  description: `${selectedPkg.name} · ${selectedPkg.totalSessions - nextUsed} sessions remaining`,
                })
                setSelectedPkg(null)
              }}
            >
              Verify OTP &amp; close session
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
