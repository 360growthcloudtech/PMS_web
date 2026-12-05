"use client"

import { useMemo, useState } from "react"
import type { ColDef, ICellRendererParams } from "ag-grid-community"
import { CloudUpload, DatabaseZap, Lock, Plus, Save, ShieldCheck } from "lucide-react"
import { toast } from "sonner"
import { DataGrid } from "@/components/data-grid"
import { PersonCell, StatusCell } from "@/components/grid-cells"
import { PageHeader } from "@/components/page-header"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { addDays, branches, branchName, CURRENT_USERS, ORGANISATION, staff, TODAY } from "@/lib/data"
import { formatNumber, initials, ROLE_LABELS } from "@/lib/format"
import { cn } from "@/lib/utils"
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

// ---------------------------------------------------------------------------
// Data migration
// ---------------------------------------------------------------------------
const MIGRATION_FIELDS = [
  ["Patient Name", "name"],
  ["Mobile No", "phone"],
  ["Email ID", "email"],
  ["DOB", "dob"],
  ["Gender", "gender"],
  ["Reg Date", "registeredOn"],
  ["Branch", "branchId"],
  ["Remarks", "— skip —"],
]

export function MigrationPage() {
  const [step, setStep] = useState(2)
  const steps = ["Upload", "Map columns", "Validate", "Import"]
  const total = 52418
  return (
    <>
      <PageHeader title="Data migration" description="Bring 50,000+ existing patient records into the new system safely, with duplicate checks and a dry run." />
      <div className="flex flex-wrap gap-2">
        {steps.map((s, i) => (
          <button
            key={s}
            onClick={() => setStep(i)}
            className={cn(
              "flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm",
              i === step ? "border-primary bg-primary text-primary-foreground" : i < step ? "border-primary/40 text-primary" : "text-muted-foreground"
            )}
          >
            <span className="flex size-5 items-center justify-center rounded-full bg-background/20 text-xs font-semibold">{i < step ? "✓" : i + 1}</span>
            {s}
          </button>
        ))}
      </div>

      {step === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed py-14 text-center">
            <CloudUpload className="size-10 text-muted-foreground" />
            <p className="font-medium">Drop a CSV / Excel export from your current software</p>
            <p className="text-sm text-muted-foreground">Patients, visits, invoices and packages — up to 500 MB per file</p>
            <Button onClick={() => setStep(1)}>Choose file</Button>
          </CardContent>
        </Card>
      )}

      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>legacy_patients_2019_2026.csv</CardTitle>
            <CardDescription>{formatNumber(total)} rows · 8 columns detected</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {MIGRATION_FIELDS.map(([src, dst]) => (
              <div key={src} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                <Input readOnly value={src} className="font-mono text-xs" />
                <span className="text-muted-foreground">→</span>
                <Select defaultValue={dst}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["name", "phone", "email", "dob", "gender", "registeredOn", "branchId", "— skip —"].map((f) => (
                      <SelectItem key={f} value={f}>
                        {f}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
          </CardContent>
          <CardFooter>
            <Button onClick={() => setStep(2)}>Run validation</Button>
          </CardFooter>
        </Card>
      )}

      {step === 2 && (
        <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
          <Card>
            <CardHeader>
              <CardTitle>Validation report (dry run)</CardTitle>
              <CardDescription>Nothing is written until you approve</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { label: "Ready to import", n: 49872, tone: "bg-emerald-500" },
                { label: "Duplicates by mobile (will merge)", n: 1934, tone: "bg-amber-500" },
                { label: "Missing mobile number", n: 418, tone: "bg-sky-500" },
                { label: "Invalid date of birth", n: 194, tone: "bg-rose-500" },
              ].map((r) => (
                <div key={r.label} className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span>{r.label}</span>
                    <span className="font-medium tabular-nums">{formatNumber(r.n)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className={cn("h-full rounded-full", r.tone)} style={{ width: `${(r.n / total) * 100}%` }} />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Rules</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {["Merge duplicates by mobile number", "Normalise phone numbers to +91", "Generate UHID for every patient", "Send welcome WhatsApp after import"].map((r, i) => (
                <Label key={r} className="flex items-center justify-between gap-3 font-normal">
                  {r}
                  <Switch defaultChecked={i < 3} />
                </Label>
              ))}
            </CardContent>
            <CardFooter>
              <Button className="w-full" onClick={() => setStep(3)}>
                <DatabaseZap /> Start import
              </Button>
            </CardFooter>
          </Card>
        </div>
      )}

      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>Importing…</CardTitle>
            <CardDescription>Running in the background. You can leave this page.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {[
              ["Patients", 38_412, 49_872],
              ["Visits", 141_220, 212_904],
              ["Invoices", 96_003, 188_351],
              ["Packages", 4_210, 9_877],
            ].map(([k, done, all]) => (
              <div key={k as string} className="space-y-1.5">
                <div className="flex justify-between text-sm">
                  <span className="font-medium">{k}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {formatNumber(done as number)} / {formatNumber(all as number)}
                  </span>
                </div>
                <Progress value={((done as number) / (all as number)) * 100} />
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------
// Super Admin Profile
// ---------------------------------------------------------------------------
export function SuperAdminProfilePage() {
  const user = CURRENT_USERS["super-admin"]
  const [name, setName] = useState(user.name)
  const [email, setEmail] = useState("vikram.malhotra@skinfinityderma.in")
  const [phone, setPhone] = useState("+91 98201 44001")
  const [twoFa, setTwoFa] = useState(true)
  const [dailyDigest, setDailyDigest] = useState(true)
  const [lowStockAlerts, setLowStockAlerts] = useState(true)

  return (
    <>
      <PageHeader
        title="My Profile"
        description="Manage your account details, branch access, and security preferences."
        actions={
          <Button onClick={() => toast.success("Profile updated", { description: "Your preferences have been saved." })}>
            <Save /> Save changes
          </Button>
        }
      />
      <div className="grid gap-4 xl:grid-cols-[340px_1fr]">
        <Card>
          <CardContent className="flex flex-col items-center gap-4 pt-6 text-center">
            <Avatar className="size-20 rounded-2xl">
              <AvatarFallback className="rounded-2xl bg-primary/10 text-xl font-semibold text-primary">
                {initials(name)}
              </AvatarFallback>
            </Avatar>
            <div>
              <h2 className="text-lg font-semibold">{name}</h2>
              <p className="text-sm text-muted-foreground">{user.subtitle} · {ORGANISATION.name}</p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Badge variant="secondary" className="gap-1">
                <ShieldCheck className="size-3.5 text-primary" /> Super Admin
              </Badge>
              <Badge variant="outline">All {branches.length} branches</Badge>
            </div>
            <div className="w-full space-y-2 border-t pt-4 text-left text-xs text-muted-foreground">
              <div className="flex justify-between">
                <span>Organisation GSTIN</span>
                <span className="font-mono text-foreground">{ORGANISATION.gstin}</span>
              </div>
              <div className="flex justify-between">
                <span>2FA Protection</span>
                <span className="font-medium text-emerald-600">{twoFa ? "Enabled" : "Disabled"}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Personal Details</CardTitle>
              <CardDescription>Contact information used for system alerts and audit logs</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="admin-name">Full name</Label>
                <Input id="admin-name" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-role">Designation</Label>
                <Input id="admin-role" readOnly value={user.subtitle} className="bg-muted/40" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-email">Email</Label>
                <Input id="admin-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="admin-phone">Mobile number</Label>
                <Input id="admin-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Security &amp; Notifications</CardTitle>
              <CardDescription>Control 2FA login verification and daily management digests</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <Label className="flex items-center justify-between gap-3 font-normal">
                <div>
                  <p className="font-medium">Two-factor authentication (2FA)</p>
                  <p className="text-xs text-muted-foreground">Require OTP verification when signing in from a new device</p>
                </div>
                <Switch checked={twoFa} onCheckedChange={setTwoFa} />
              </Label>
              <Label className="flex items-center justify-between gap-3 font-normal">
                <div>
                  <p className="font-medium">Daily group collection digest</p>
                  <p className="text-xs text-muted-foreground">Receive end-of-day revenue summary across all branches</p>
                </div>
                <Switch checked={dailyDigest} onCheckedChange={setDailyDigest} />
              </Label>
              <Label className="flex items-center justify-between gap-3 font-normal">
                <div>
                  <p className="font-medium">Critical low-stock &amp; expiry alerts</p>
                  <p className="text-xs text-muted-foreground">Instant alert when pharmacy items hit reorder level</p>
                </div>
                <Switch checked={lowStockAlerts} onCheckedChange={setLowStockAlerts} />
              </Label>
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  )
}
