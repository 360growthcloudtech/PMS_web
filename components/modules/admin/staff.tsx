"use client"

import { useMemo, useState } from "react"
import type { ColDef } from "ag-grid-community"
import { Clock, IndianRupee, Mail, Phone, Star, UserPlus } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { PersonCell, StatusCell } from "@/components/grid-cells"
import { PageHeader } from "@/components/page-header"
import { StatusBadge } from "@/components/status-badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { branchName, inBranch, procedureName, staff } from "@/lib/data"
import { formatINR, initials, ROLE_LABELS } from "@/lib/format"
import type { Staff } from "@/lib/types"

export function DoctorProfileCard({ d }: { d: Staff }) {
  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-start gap-3">
          <Avatar size="lg">
            <AvatarFallback className="bg-primary/10 text-primary">{initials(d.name)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold">{d.name}</p>
            <p className="truncate text-xs text-muted-foreground">{d.qualification}</p>
            <p className="truncate text-xs font-medium text-primary">{d.speciality}</p>
          </div>
          <span className="flex items-center gap-1 text-sm font-medium">
            <Star className="size-3.5 fill-amber-400 text-amber-400" /> {d.rating}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Clock className="size-3.5" /> {d.timings}
          </span>
          <span>{d.workingDays}</span>
          <span className="flex items-center gap-1.5">
            <IndianRupee className="size-3.5" /> {formatINR(d.fee ?? 0)} consult
          </span>
          <span>{d.experience} yrs experience</span>
          <span className="flex items-center gap-1.5">
            <Phone className="size-3.5" /> {d.phone}
          </span>
          <span className="flex items-center gap-1.5 truncate">
            <Mail className="size-3.5" /> {d.email.split("@")[0]}
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          {d.procedures?.map((p) => (
            <Badge key={p} variant="outline" className="text-[11px]">
              {procedureName(p)}
            </Badge>
          ))}
        </div>
        <div className="flex items-center justify-between border-t pt-2 text-xs">
          <span className="text-muted-foreground">{branchName(d.branchId)}</span>
          <StatusBadge status={d.status} />
        </div>
      </CardContent>
    </Card>
  )
}

export function StaffModule() {
  const { branch } = useBranch()
  const [tab, setTab] = useState("doctors")
  const rows = useMemo(() => inBranch(staff, branch).filter((s) => s.role !== "super_admin"), [branch])
  const doctorRows = rows.filter((s) => s.role === "doctor")

  const columnDefs = useMemo<ColDef<Staff>[]>(
    () => [
      { field: "name", cellRenderer: PersonCell, minWidth: 220, pinned: "left" },
      { field: "role", valueFormatter: (p) => ROLE_LABELS[p.value], maxWidth: 140 },
      { field: "speciality", minWidth: 200 },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value) },
      { field: "phone", minWidth: 150 },
      { field: "email", minWidth: 240 },
      { field: "experience", headerName: "Exp (yrs)", maxWidth: 110 },
      { field: "rating", maxWidth: 100 },
      { field: "status", cellRenderer: StatusCell, maxWidth: 120 },
    ],
    []
  )

  return (
    <>
      <PageHeader
        title="Staff & doctors"
        description="Doctor profiles with qualification, speciality, timings, procedures and fees. Role-based logins for every staff member."
        actions={
          <Button onClick={() => toast.info("Invite sent", { description: "Staff member receives a login link by email" })}>
            <UserPlus /> Add staff
          </Button>
        }
      />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="doctors">Doctors ({doctorRows.length})</TabsTrigger>
          <TabsTrigger value="all">All staff ({rows.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="doctors" className="mt-2 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {doctorRows.map((d) => (
            <DoctorProfileCard key={d.id} d={d} />
          ))}
        </TabsContent>
        <TabsContent value="all" className="mt-2">
          <DataGrid rowData={rows} columnDefs={columnDefs} height={560} exportName="staff" searchPlaceholder="Search staff…" />
        </TabsContent>
      </Tabs>
    </>
  )
}
