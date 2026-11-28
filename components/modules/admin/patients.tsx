"use client"

import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"
import type { ColDef } from "ag-grid-community"
import { CircleAlert, Link2, QrCode, UserPlus, Users } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, inrFormatter, PersonCell, StatusCell, TagsCell } from "@/components/grid-cells"
import { PageHeader, StatCard } from "@/components/page-header"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { addDays, branches, branchName, inBranch, patients, TODAY } from "@/lib/data"
import { formatINRCompact, formatNumber } from "@/lib/format"
import type { Patient } from "@/lib/types"

function QrPlaceholder() {
  // Deterministic pseudo-QR pattern for the mock registration link.
  const cells = Array.from({ length: 21 * 21 }, (_, i) => {
    const x = i % 21
    const y = Math.floor(i / 21)
    const finder = (cx: number, cy: number) => x >= cx && x < cx + 7 && y >= cy && y < cy + 7
    if (finder(0, 0) || finder(14, 0) || finder(0, 14)) {
      const lx = x % 14 === x ? x : x - 14
      const ly = y % 14 === y ? y : y - 14
      const edge = lx === 0 || lx === 6 || ly === 0 || ly === 6
      const core = lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4
      return edge || core
    }
    return ((x * 7 + y * 13 + x * y) % 5) < 2
  })
  return (
    <div className="grid size-40 grid-cols-21 gap-0 rounded-lg border bg-white p-2" style={{ gridTemplateColumns: "repeat(21, 1fr)" }}>
      {cells.map((on, i) => (
        <div key={i} className={on ? "bg-zinc-900" : "bg-white"} />
      ))}
    </div>
  )
}

function RegisterPatientDialog({ defaultBranch }: { defaultBranch: string }) {
  const [open, setOpen] = useState(false)
  const [phone, setPhone] = useState("")
  const [name, setName] = useState("")
  const digits = phone.replace(/\D/g, "").slice(-10)
  const duplicate = digits.length === 10 ? patients.find((p) => p.phone.replace(/\D/g, "").endsWith(digits)) : undefined

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus /> Register patient
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Register new patient</DialogTitle>
          <DialogDescription>Front-desk entry. Duplicate check runs on the mobile number as you type.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="phone">Mobile number *</Label>
            <Input id="phone" placeholder="+91 98765 43210" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <p className="text-xs text-muted-foreground">Try {patients[3].phone} to see the duplicate check.</p>
          </div>
          {duplicate && (
            <Alert variant="destructive" className="sm:col-span-2">
              <CircleAlert />
              <AlertTitle>Patient already exists</AlertTitle>
              <AlertDescription>
                {duplicate.name} · {duplicate.uhid} · registered at {branchName(duplicate.branchId)}. Open the existing profile
                instead of creating a duplicate.
              </AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor="name">Full name *</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input id="email" type="email" />
          </div>
          <div className="space-y-2">
            <Label>Gender</Label>
            <Select defaultValue="Female">
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["Female", "Male", "Other"].map((g) => (
                  <SelectItem key={g} value={g}>
                    {g}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="dob">Date of birth</Label>
            <Input id="dob" type="date" />
          </div>
          <div className="space-y-2">
            <Label>Branch</Label>
            <Select defaultValue={defaultBranch === "all" ? branches[0].id : defaultBranch}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {branches.filter((b) => b.status === "Active").map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>How did they hear about us?</Label>
            <Select defaultValue="Walk-in">
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["Walk-in", "Referral", "Instagram", "Google", "Online Link", "QR Code"].map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="allergies">Known allergies / medical history</Label>
            <Input id="allergies" placeholder="e.g. Lidocaine, diabetes" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button
            disabled={!!duplicate || digits.length !== 10 || !name}
            onClick={() => {
              setOpen(false)
              toast.success(`${name} registered`, { description: "UHID generated · Welcome message sent on WhatsApp" })
              setName("")
              setPhone("")
            }}
          >
            Register
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function SelfRegistrationDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">
          <QrCode /> Self-registration QR
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Self-registration</DialogTitle>
          <DialogDescription>Patients scan at the front desk or open the link to fill their own details.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col items-center gap-4 py-2">
          <QrPlaceholder />
          <div className="flex w-full items-center gap-2">
            <Input readOnly value="https://skinfinityderma.in/register?b=MUM" className="font-mono text-xs" />
            <Button
              variant="outline"
              size="icon"
              onClick={() => toast.success("Link copied")}
              aria-label="Copy link"
            >
              <Link2 />
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function PatientsModule({ base }: { base: string }) {
  const { branch } = useBranch()
  const router = useRouter()
  const rows = useMemo(() => inBranch(patients, branch), [branch])

  const columnDefs = useMemo<ColDef<Patient>[]>(
    () => [
      { field: "name", headerName: "Patient", cellRenderer: PersonCell, minWidth: 220, pinned: "left" },
      { field: "phone", headerName: "Mobile", minWidth: 150 },
      { field: "gender", maxWidth: 110 },
      { field: "age", maxWidth: 90, filter: "agNumberColumnFilter" },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: branch !== "all" },
      { field: "lastVisit", headerName: "Last visit", valueFormatter: dateFormatter, sort: "desc", minWidth: 130 },
      { field: "visits", maxWidth: 100, filter: "agNumberColumnFilter" },
      { field: "totalSpent", headerName: "Lifetime value", valueFormatter: inrFormatter, filter: "agNumberColumnFilter" },
      {
        field: "pendingDue",
        headerName: "Due",
        valueFormatter: inrFormatter,
        cellClass: (p) => (p.value > 0 ? "text-rose-600 dark:text-rose-400 font-medium" : "text-muted-foreground"),
        filter: "agNumberColumnFilter",
      },
      { field: "loyaltyPoints", headerName: "Points", maxWidth: 110 },
      { field: "source", minWidth: 120 },
      { field: "tags", cellRenderer: TagsCell, cellDataType: false, minWidth: 250, sortable: false },
      { field: "status", cellRenderer: StatusCell, maxWidth: 120 },
    ],
    [branch]
  )

  const due = rows.reduce((s, p) => s + p.pendingDue, 0)
  const newThisMonth = rows.filter((p) => p.registeredOn >= addDays(TODAY, -29)).length

  return (
    <>
      <PageHeader
        title="Patients"
        description="Every patient has one profile across all branches — history, notes, photos, consents, packages and bills."
        actions={
          <>
            <SelfRegistrationDialog />
            <RegisterPatientDialog defaultBranch={branch} />
          </>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total patients" value={formatNumber(rows.length)} icon={Users} hint="Includes migrated records" />
        <StatCard label="New in last 30 days" value={newThisMonth} icon={UserPlus} tone="info" />
        <StatCard label="Active package holders" value={rows.filter((p) => p.tags.includes("Package holder")).length} tone="success" icon={Users} />
        <StatCard label="Outstanding dues" value={formatINRCompact(due)} tone="warning" icon={CircleAlert} />
      </div>
      <DataGrid
        rowData={rows}
        columnDefs={columnDefs}
        height={620}
        searchPlaceholder="Search name, UHID, phone…"
        exportName="patients"
        onRowClicked={(p) => router.push(`${base}/patients/${p.id}`)}
      />
    </>
  )
}
