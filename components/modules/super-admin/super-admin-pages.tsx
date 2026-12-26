"use client"

import { useMemo, useState } from "react"
import type { ColDef, ICellRendererParams } from "ag-grid-community"
import { Lock, Plus } from "lucide-react"
import { toast } from "sonner"
import { DataGrid } from "@/components/data-grid"
import { PersonCell, StatusCell } from "@/components/grid-cells"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { addDays, branchName, staff, TODAY } from "@/lib/data"
import { ROLE_LABELS } from "@/lib/format"
import type { Role, Staff } from "@/lib/types"

// ---------------------------------------------------------------------------
// Users & roles
// ---------------------------------------------------------------------------
const MODULES = ["Patients", "Appointments", "Clinical notes", "Photos & consents", "Billing", "Packages & loyalty", "Inventory", "WhatsApp", "Reports", "Staff & roles", "Settings"]
const ROLES: Role[] = ["super_admin", "admin", "manager", "doctor", "therapist", "counsellor", "pharmacist", "receptionist"]
const DEFAULT_ACCESS: Record<Role, number[]> = {
  super_admin: MODULES.map((_, i) => i),
  admin: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  manager: [0, 1, 4, 5, 6, 7, 8],
  doctor: [0, 1, 2, 3, 8],
  therapist: [0, 1, 2, 3],
  counsellor: [0, 1, 2, 5],
  pharmacist: [0, 6],
  receptionist: [0, 1, 4, 5, 7],
}

function TwoFaCell({ value }: ICellRendererParams) {
  return value ? <Badge variant="secondary"><Lock className="size-3" /> On</Badge> : <span className="text-xs text-muted-foreground">Off</span>
}

export function UsersRolesPage() {
  const [access, setAccess] = useState(DEFAULT_ACCESS)
  const rows = useMemo(
    () => staff.map((s, i) => ({ ...s, lastLogin: `${addDays(TODAY, -(i % 4))} ${String(8 + (i % 10)).padStart(2, "0")}:${String((i * 7) % 60).padStart(2, "0")}`, twoFa: i % 3 !== 0 })),
    []
  )
  const cols = useMemo<ColDef<(typeof rows)[number]>[]>(
    () => [
      { field: "name", cellRenderer: PersonCell, minWidth: 220, pinned: "left" },
      { field: "email", minWidth: 250 },
      { field: "role", valueFormatter: (p) => ROLE_LABELS[p.value], maxWidth: 150 },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value) },
      { field: "lastLogin", headerName: "Last login", minWidth: 150 },
      { field: "twoFa", headerName: "2FA", cellRenderer: TwoFaCell, maxWidth: 100 },
      { field: "status", cellRenderer: StatusCell, maxWidth: 120 },
    ],
    []
  )

  const toggle = (role: Role, idx: number) =>
    setAccess((a) => ({ ...a, [role]: a[role].includes(idx) ? a[role].filter((x) => x !== idx) : [...a[role], idx] }))

  return (
    <>
      <PageHeader
        title="Users & roles"
        description="Role-based access for therapist, counsellor, doctor, pharmacist, manager and admin. Every view and change is logged."
        actions={
          <Button onClick={() => toast.success("Invitation sent")}>
            <Plus /> Invite user
          </Button>
        }
      />
      <Tabs defaultValue="users">
        <TabsList>
          <TabsTrigger value="users">Users ({rows.length})</TabsTrigger>
          <TabsTrigger value="roles">Role permissions</TabsTrigger>
        </TabsList>
        <TabsContent value="users" className="mt-2">
          <DataGrid<Staff & { lastLogin: string; twoFa: boolean }> rowData={rows} columnDefs={cols} height={560} exportName="users" searchPlaceholder="Search users…" />
        </TabsContent>
        <TabsContent value="roles" className="mt-2">
          <Card>
            <CardHeader>
              <CardTitle>Permission matrix</CardTitle>
              <CardDescription>Patients can only ever see their own data — this is enforced separately from staff roles.</CardDescription>
              <CardAction>
                <Button size="sm" onClick={() => toast.success("Permissions saved", { description: "Applied to all branches" })}>
                  Save
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-44">Module</TableHead>
                    {ROLES.map((r) => (
                      <TableHead key={r} className="text-center">
                        {ROLE_LABELS[r]}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {MODULES.map((m, i) => (
                    <TableRow key={m}>
                      <TableCell className="font-medium">{m}</TableCell>
                      {ROLES.map((r) => (
                        <TableCell key={r} className="text-center">
                          <Checkbox checked={access[r].includes(i)} disabled={r === "super_admin"} onCheckedChange={() => toggle(r, i)} aria-label={`${ROLE_LABELS[r]} – ${m}`} />
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}
