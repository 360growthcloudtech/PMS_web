"use client"

import { useMemo, useState } from "react"
import type { ColDef } from "ag-grid-community"
import { Banknote, Check, ChevronsUpDown, CreditCard, Gift, IndianRupee, Package, Plus, Receipt, Smartphone, Trash2, Wallet } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { dateFormatter, inrFormatter, PatientIdCell, StatusCell } from "@/components/grid-cells"
import { InvoicePreview } from "@/components/invoice-preview"
import { PageHeader, StatCard } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import {
  addDays,
  branchName,
  getPatient,
  inBranch,
  invoices,
  patientPackages,
  patients,
  procedures,
  staffName,
  sumInvoices,
  TODAY,
} from "@/lib/data"
import { formatINR, formatINRCompact } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { Invoice, PaymentMode } from "@/lib/types"

const PRODUCTS = [
  { id: "RT-1", name: "Sunscreen SPF 50", price: 1250 },
  { id: "RT-2", name: "Minoxidil 5% Solution", price: 950 },
  { id: "RT-3", name: "Vitamin C Serum", price: 1800 },
  { id: "RT-4", name: "Biotin Supplements (60 tabs)", price: 700 },
]

interface Line {
  key: string
  ref: string
  description: string
  rate: number
  qty: number
  packageId?: string
}

function NewInvoice({ branchId }: { branchId: string }) {
  const [patientId, setPatientId] = useState("P-0001")
  const [pickerOpen, setPickerOpen] = useState(false)
  const [lines, setLines] = useState<Line[]>([
    { key: "l1", ref: "PR-13", description: "Laser Hair Reduction – Full Face", rate: 4000, qty: 1 },
    { key: "l2", ref: "RT-1", description: "Sunscreen SPF 50", rate: 1250, qty: 1 },
  ])
  const [usePackage, setUsePackage] = useState<Record<string, boolean>>({ l1: true })
  const [redeem, setRedeem] = useState(0)
  const [discountPct, setDiscountPct] = useState(0)
  const [mode, setMode] = useState<PaymentMode>("UPI")
  const [addItem, setAddItem] = useState("PR-09")

  const patient = getPatient(patientId)!
  const pkgs = patientPackages(patientId).filter((p) => p.usedSessions < p.totalSessions)

  const computed = lines.map((l) => {
    const pkg = pkgs.find((p) => p.procedureId === l.ref)
    const deducted = !!pkg && !!usePackage[l.key]
    return { ...l, pkg, deducted, amount: deducted ? 0 : l.rate * l.qty }
  })
  const subtotal = computed.reduce((s, l) => s + l.amount, 0)
  const discount = Math.round((subtotal * discountPct) / 100)
  const taxable = subtotal - discount
  const gst = Math.round(taxable * 0.18)
  const maxRedeem = Math.min(patient.loyaltyPoints, taxable + gst)
  const redeemed = Math.min(redeem, maxRedeem)
  const total = taxable + gst - redeemed
  const pointsEarned = Math.floor(total / 100)

  const add = () => {
    const proc = procedures.find((p) => p.id === addItem)
    const prod = PRODUCTS.find((p) => p.id === addItem)
    const item = proc ? { ref: proc.id, description: proc.name, rate: proc.price } : prod ? { ref: prod.id, description: prod.name, rate: prod.price } : null
    if (!item) return
    const key = `l${lines.length + 1}-${addItem}`
    setLines([...lines, { key, qty: 1, ...item }])
    if (pkgs.some((p) => p.procedureId === item.ref)) setUsePackage({ ...usePackage, [key]: true })
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
      <Card>
        <CardHeader>
          <CardTitle>Bill items</CardTitle>
          <CardDescription>Consultations, procedures and products. Package sessions are deducted automatically.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Patient</Label>
            <Popover open={pickerOpen} onOpenChange={setPickerOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" role="combobox" className="w-full justify-between font-normal">
                  {patient.name} · {patient.uhid} · {patient.phone}
                  <ChevronsUpDown className="opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
                <Command>
                  <CommandInput placeholder="Search patients…" />
                  <CommandList>
                    <CommandEmpty>No patient found.</CommandEmpty>
                    <CommandGroup>
                      {patients
                        .filter((p) => p.branchId === branchId)
                        .slice(0, 80)
                        .map((p) => (
                          <CommandItem
                            key={p.id}
                            value={`${p.name} ${p.uhid} ${p.phone}`}
                            onSelect={() => {
                              setPatientId(p.id)
                              setRedeem(0)
                              setPickerOpen(false)
                            }}
                          >
                            <Check className={cn(patientId === p.id ? "opacity-100" : "opacity-0")} />
                            {p.name}
                            <span className="ml-auto text-xs text-muted-foreground">{p.loyaltyPoints} pts</span>
                          </CommandItem>
                        ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
          </div>

          <div className="flex flex-wrap gap-2">
            {pkgs.map((p) => (
              <Badge key={p.id} variant="secondary" className="gap-1">
                <Package className="size-3" /> {p.name}: {p.totalSessions - p.usedSessions} left
              </Badge>
            ))}
            <Badge variant="secondary" className="gap-1">
              <Gift className="size-3" /> {patient.loyaltyPoints} loyalty points
            </Badge>
            {patient.pendingDue > 0 && <Badge variant="destructive">Previous due {formatINR(patient.pendingDue)}</Badge>}
          </div>

          <div className="overflow-hidden rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">Item</th>
                  <th className="w-20 px-3 py-2 text-right font-medium">Qty</th>
                  <th className="px-3 py-2 text-right font-medium">Rate</th>
                  <th className="px-3 py-2 text-right font-medium">Amount</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {computed.map((l) => (
                  <tr key={l.key} className="border-t">
                    <td className="px-3 py-2">
                      <p className="font-medium">{l.description}</p>
                      {l.pkg && (
                        <label className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                          <Switch
                            size="sm"
                            checked={!!usePackage[l.key]}
                            onCheckedChange={(v) => setUsePackage({ ...usePackage, [l.key]: v })}
                          />
                          Deduct 1 session from package ({l.pkg.totalSessions - l.pkg.usedSessions} → {l.pkg.totalSessions - l.pkg.usedSessions - (usePackage[l.key] ? 1 : 0)} left)
                        </label>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Input
                        type="number"
                        min={1}
                        value={l.qty}
                        onChange={(e) => setLines(lines.map((x) => (x.key === l.key ? { ...x, qty: Math.max(1, Number(e.target.value)) } : x)))}
                        className="h-7 w-16 text-right"
                      />
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{formatINR(l.rate)}</td>
                    <td className={cn("px-3 py-2 text-right tabular-nums", l.deducted && "text-emerald-600")}>{l.deducted ? "Package" : formatINR(l.amount)}</td>
                    <td className="px-1">
                      <Button variant="ghost" size="icon-sm" aria-label="Remove" onClick={() => setLines(lines.filter((x) => x.key !== l.key))}>
                        <Trash2 />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-2">
            <Select value={addItem} onValueChange={setAddItem}>
              <SelectTrigger className="flex-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {procedures.filter((p) => p.active).map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name} · {formatINR(p.price)}
                  </SelectItem>
                ))}
                {PRODUCTS.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    🛍 {p.name} · {formatINR(p.price)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={add}>
              <Plus /> Add
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="h-fit">
        <CardHeader>
          <CardTitle>Summary</CardTitle>
          <CardDescription>GST @ 18% split as CGST 9% + SGST 9%</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="discount">Discount %</Label>
              <Input id="discount" type="number" min={0} max={50} value={discountPct} onChange={(e) => setDiscountPct(Math.min(50, Math.max(0, Number(e.target.value))))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="redeem">Redeem points</Label>
              <Input id="redeem" type="number" min={0} max={maxRedeem} value={redeem} onChange={(e) => setRedeem(Math.max(0, Number(e.target.value)))} />
            </div>
          </div>
          <div className="space-y-1.5">
            {[
              ["Subtotal", formatINR(subtotal)],
              ["Discount", `− ${formatINR(discount)}`],
              ["CGST 9%", formatINR(gst / 2)],
              ["SGST 9%", formatINR(gst / 2)],
              ["Loyalty redeemed (1 pt = ₹1)", `− ${formatINR(redeemed)}`],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between text-muted-foreground">
                <span>{k}</span>
                <span className="tabular-nums">{v}</span>
              </div>
            ))}
            <Separator />
            <div className="flex justify-between text-lg font-semibold">
              <span>Total</span>
              <span className="tabular-nums">{formatINR(total)}</span>
            </div>
            <p className="text-xs text-emerald-600">Patient earns {pointsEarned} loyalty points on this bill</p>
          </div>
          <div className="space-y-1.5">
            <Label>Payment mode</Label>
            <ToggleGroup type="single" variant="outline" value={mode} onValueChange={(v) => v && setMode(v as PaymentMode)} className="w-full">
              <ToggleGroupItem value="UPI" className="flex-1">
                <Smartphone /> UPI
              </ToggleGroupItem>
              <ToggleGroupItem value="Card" className="flex-1">
                <CreditCard /> Card
              </ToggleGroupItem>
              <ToggleGroupItem value="Cash" className="flex-1">
                <Banknote /> Cash
              </ToggleGroupItem>
            </ToggleGroup>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => toast.info("Saved as pending", { description: "Payment reminder will go out in 3 days" })}>
              Mark pending
            </Button>
            <Button
              onClick={() =>
                toast.success(`Invoice INV/MUM/26-27/${String(invoices.length + 1).padStart(5, "0")} created`, {
                  description: `${formatINR(total)} via ${mode} · invoice link + ${pointsEarned} points sent on WhatsApp`,
                })
              }
            >
              <Receipt /> Collect &amp; send
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export function BillingModule() {
  const { branch } = useBranch()
  const [status, setStatus] = useState<"all" | Invoice["status"]>("all")
  const [preview, setPreview] = useState<Invoice | null>(null)

  const rows = useMemo(
    () => inBranch(invoices, branch).filter((i) => i.date >= addDays(TODAY, -45) && (status === "all" || i.status === status)).reverse(),
    [branch, status]
  )
  const today = sumInvoices(inBranch(invoices, branch).filter((i) => i.date === TODAY))
  const month = sumInvoices(inBranch(invoices, branch).filter((i) => i.date >= addDays(TODAY, -29)))
  const gstMonth = inBranch(invoices, branch)
    .filter((i) => i.date >= addDays(TODAY, -29))
    .reduce((s, i) => s + i.gstAmount, 0)

  const columnDefs = useMemo<ColDef<Invoice>[]>(
    () => [
      { field: "number", headerName: "Invoice #", minWidth: 190, pinned: "left" },
      { field: "date", valueFormatter: dateFormatter, maxWidth: 130 },
      { field: "patientId", headerName: "Patient", cellRenderer: PatientIdCell, minWidth: 210 },
      { field: "category", maxWidth: 140 },
      { field: "doctorId", headerName: "Doctor", valueFormatter: (p) => staffName(p.value) },
      { field: "branchId", headerName: "Branch", valueFormatter: (p) => branchName(p.value), hide: branch !== "all" },
      { field: "subtotal", valueFormatter: inrFormatter },
      { field: "gstAmount", headerName: "GST", valueFormatter: inrFormatter, maxWidth: 120 },
      { field: "loyaltyRedeemed", headerName: "Points used", maxWidth: 130 },
      { field: "total", valueFormatter: inrFormatter, cellClass: "font-medium" },
      { field: "paid", valueFormatter: inrFormatter },
      { field: "mode", maxWidth: 110 },
      { field: "status", cellRenderer: StatusCell, maxWidth: 120 },
    ],
    [branch]
  )

  return (
    <>
      <PageHeader title="Billing" description="GST invoices for consultations, procedures and products, with package deduction and loyalty." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Billed today" value={formatINR(today.billed)} icon={Receipt} />
        <StatCard label="Collected today" value={formatINR(today.collected)} icon={IndianRupee} tone="success" />
        <StatCard label="Pending (30 days)" value={formatINRCompact(month.pending)} icon={Wallet} tone="warning" hint="Auto-reminders on" />
        <StatCard label="GST collected (30 days)" value={formatINRCompact(gstMonth)} icon={Receipt} tone="info" />
      </div>
      <Tabs defaultValue="invoices">
        <TabsList>
          <TabsTrigger value="invoices">Invoices</TabsTrigger>
          <TabsTrigger value="new">New invoice</TabsTrigger>
        </TabsList>
        <TabsContent value="invoices" className="mt-2">
          <DataGrid
            rowData={rows}
            columnDefs={columnDefs}
            height={600}
            exportName="invoices"
            searchPlaceholder="Search invoice #, patient…"
            onRowClicked={setPreview}
            toolbar={
              <ToggleGroup type="single" variant="outline" size="sm" value={status} onValueChange={(v) => v && setStatus(v as typeof status)}>
                <ToggleGroupItem value="all">All</ToggleGroupItem>
                <ToggleGroupItem value="Paid">Paid</ToggleGroupItem>
                <ToggleGroupItem value="Partial">Partial</ToggleGroupItem>
                <ToggleGroupItem value="Pending">Pending</ToggleGroupItem>
              </ToggleGroup>
            }
          />
        </TabsContent>
        <TabsContent value="new" className="mt-2">
          <NewInvoice branchId={branch === "all" ? "BR-MUM" : branch} />
        </TabsContent>
      </Tabs>
      <InvoicePreview invoice={preview} onOpenChange={(o) => !o && setPreview(null)} />
    </>
  )
}
