"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Pill,
  Printer,
  QrCode,
  Search,
  ShoppingBag,
  ThermometerSnowflake,
} from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { DateRangeFilter, type DateRangeValue } from "@/components/date-range-filter"
import { PageHeader, StatCard } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  addDays,
  branchName,
  getPatient,
  inBranch,
  invoices,
  patientName,
  prescriptions,
  staffName,
  TODAY,
} from "@/lib/data"
import { formatDateShort, formatINR } from "@/lib/format"
import { availableStock, stockState } from "@/lib/stock"
import { cn } from "@/lib/utils"

export function PharmacyDashboard({ base }: { base: string }) {
  const { branch } = useBranch()
  const [query, setQuery] = useState("")
  const [showAllRx, setShowAllRx] = useState(false)
  const [dateRange, setDateRange] = useState<DateRangeValue>({ from: addDays(TODAY, -29), to: TODAY })
  const [dispensedIds, setDispensedIds] = useState<Record<string, boolean>>({})
  const [orderedIds, setOrderedIds] = useState<Record<string, boolean>>({})
  const [flaggedIds, setFlaggedIds] = useState<Record<string, boolean>>({})
  const [scanOpen, setScanOpen] = useState(false)
  const [batchCode, setBatchCode] = useState("BT-2609-A")
  const [retailOpen, setRetailOpen] = useState(false)
  const [otcExtra, setOtcExtra] = useState({ count: 0, amount: 0 })

  const branchRx = useMemo(() => {
    const list = prescriptions.filter((rx) => {
      const branchOk = branch === "all" || getPatient(rx.patientId)?.branchId === branch
      return branchOk && rx.date >= dateRange.from && rx.date <= dateRange.to
    })
    return list
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 30)
      .map((rx, idx) => {
        const isDispensed = !!dispensedIds[rx.id] || idx >= 11
        const estValue = rx.medicines.length * 640 + ((idx * 170) % 700)
        return {
          ...rx,
          rxCode: `RX-${8841 - idx}`,
          isDispensed,
          estValue,
          urgent: idx < 3,
        }
      })
  }, [branch, dispensedIds, dateRange])

  const pendingRx = branchRx.filter((r) => !r.isDispensed)
  const dispensedRx = branchRx.filter((r) => r.isDispensed)
  const dispensedValue = dispensedRx.reduce((s, r) => s + r.estValue, 0)

  const { visibleRx, totalFilteredRx } = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = q
      ? branchRx.filter(
          (r) =>
            r.rxCode.toLowerCase().includes(q) ||
            patientName(r.patientId).toLowerCase().includes(q) ||
            staffName(r.doctorId).toLowerCase().includes(q) ||
            r.medicines.some((m) => m.name.toLowerCase().includes(q))
        )
      : branchRx
    return {
      visibleRx: showAllRx ? filtered : filtered.slice(0, 6),
      totalFilteredRx: filtered.length,
    }
  }, [branchRx, query, showAllRx])

  const { inventory } = useClinicSetup()
  const branchInventory = useMemo(() => inBranch(inventory, branch), [inventory, branch])
  const lowStockItems = useMemo(
    () =>
      branchInventory
        .filter((i) => stockState(i, TODAY) !== "In stock")
        .sort((a, b) => availableStock(a, TODAY) - availableStock(b, TODAY)),
    [branchInventory]
  )
  const outOfStockCount = lowStockItems.filter((i) => availableStock(i, TODAY) === 0).length

  const expiringItems = useMemo(() => {
    const cutoff = addDays(TODAY, 60)
    return branchInventory
      .filter((i) => i.expiry && i.expiry <= cutoff)
      .sort((a, b) => a.expiry.localeCompare(b.expiry))
  }, [branchInventory])

  const retailStats = useMemo(() => {
    let sales = otcExtra.amount
    let kits = otcExtra.count
    for (const inv of inBranch(invoices, branch)) {
      if (inv.date < dateRange.from || inv.date > dateRange.to) continue
      for (const item of inv.items) {
        if (item.category === "Product") {
          sales += item.qty * item.rate
          kits += item.qty
        }
      }
    }
    return { sales, kits }
  }, [branch, otcExtra, dateRange])

  const retailCatalog = useMemo(
    () =>
      branchInventory
        .filter((i) => (i.category === "Retail" || i.category === "Topical" || i.category === "Hair Care") && i.price > 0 && availableStock(i, TODAY) > 0)
        // Items marked "Sold over the counter" come first.
        .sort((a, b) => Number(b.category === "Retail") - Number(a.category === "Retail") || a.name.localeCompare(b.name)),
    [branchInventory]
  )

  return (
    <>
      <PageHeader
        title="Pharmacy Dispensing & Stock"
        description={`${branch === "all" ? "All branches" : branchName(branch)} · Real-time e-prescriptions from dermatology suites and clinical consumable alerts`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DateRangeFilter value={dateRange} onChange={setDateRange} />
            <Button variant="outline" onClick={() => setScanOpen(true)}>
              <QrCode /> Scan Batch
            </Button>
            <Button onClick={() => setRetailOpen(true)}>
              <ShoppingBag /> Quick Retail POS
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Pending Rx Queue"
          value={pendingRx.length}
          icon={ClipboardList}
          tone="info"
          hint={`${pendingRx.filter((r) => r.urgent).length} urgent post-procedure kits`}
        />
        <StatCard
          label="Dispensed Today"
          value={dispensedRx.length}
          icon={CheckCircle2}
          tone="success"
          hint={`${formatINR(dispensedValue + retailStats.sales)} retail + Rx value`}
        />
        <StatCard
          label="Low Stock Alerts"
          value={lowStockItems.length}
          icon={AlertTriangle}
          tone="danger"
          hint={`${outOfStockCount} items out of stock`}
        />
        <StatCard
          label="Expiring Soon"
          value={`${expiringItems.length} batches`}
          icon={Clock}
          tone="warning"
          hint={`${Object.values(flaggedIds).filter(Boolean).length} flagged for vendor return`}
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>e-Prescription Dispensing Queue</CardTitle>
                <CardDescription>Verify batch numbers and dispense topical kits directly to patients</CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative w-52">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search Rx ID, patient, drug…"
                    className="h-8 pl-8 text-xs"
                  />
                </div>
                <Badge variant="secondary">{pendingRx.length} pending</Badge>
                {totalFilteredRx > 6 && (
                  <Button size="xs" variant="outline" onClick={() => setShowAllRx((v) => !v)}>
                    {showAllRx ? "Show top 6" : `View all (${totalFilteredRx})`}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="w-full text-sm">
                <thead className="border-y bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-medium">Rx ID</th>
                    <th className="px-4 py-2.5 text-left font-medium">Patient &amp; Prescriber</th>
                    <th className="px-4 py-2.5 text-left font-medium">Prescribed Items</th>
                    <th className="px-4 py-2.5 text-left font-medium">Status</th>
                    <th className="px-4 py-2.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {visibleRx.map((rx) => (
                    <tr key={rx.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-mono text-xs text-sky-700 dark:text-sky-400">{rx.rxCode}</td>
                      <td className="px-4 py-3">
                        <Link href={`${base}/patients/${rx.patientId}`} className="font-medium hover:underline">
                          {patientName(rx.patientId)}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {staffName(rx.doctorId)} · {rx.diagnosis}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">
                          {rx.medicines.map((m) => m.name).slice(0, 2).join(" + ")}
                          {rx.medicines.length > 2 ? ` +${rx.medicines.length - 2}` : ""}
                        </p>
                        <p className="text-xs text-teal-700 dark:text-teal-400">
                          {rx.medicines.length} items · {formatINR(rx.estValue)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {rx.isDispensed ? (
                          <Badge variant="secondary" className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                            Dispensed
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="bg-teal-500/15 text-teal-700 dark:text-teal-300">
                            Ready
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!rx.isDispensed ? (
                          <Button
                            size="xs"
                            onClick={() => {
                              setDispensedIds((prev) => ({ ...prev, [rx.id]: true }))
                              toast.success(`${rx.rxCode} dispensed to ${patientName(rx.patientId)}`, {
                                description: `${rx.medicines.length} items · Batch verified & stock updated`,
                              })
                            }}
                          >
                            <Pill className="size-3" /> Dispense
                          </Button>
                        ) : (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() =>
                              toast.success(`Label printed for ${rx.rxCode}`, {
                                description: `${patientName(rx.patientId)} · Dosage instructions attached`,
                              })
                            }
                          >
                            <Printer className="size-3" /> Print Label
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {visibleRx.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-sm text-muted-foreground">
                        No prescriptions match your search.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Batches Expiring Within 60 Days</CardTitle>
              <CardAction>
                <Button variant="ghost" size="xs" asChild>
                  <Link href={`${base}/inventory`}>View all</Link>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {expiringItems.slice(0, 4).map((item) => {
                const flagged = !!flaggedIds[item.id]
                return (
                  <div key={`${item.id}-${item.branchId}`} className="flex items-center justify-between gap-2 rounded-xl border bg-muted/20 p-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{item.name}</p>
                      <p className="text-xs text-muted-foreground">
                        SKU {item.sku} · {item.stock} {item.unit}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Badge variant="destructive" className="text-[10px]">
                        Exp {formatDateShort(item.expiry)}
                      </Badge>
                      <Button
                        size="xs"
                        variant={flagged ? "secondary" : "ghost"}
                        onClick={() => {
                          setFlaggedIds((prev) => ({ ...prev, [item.id]: true }))
                          toast.info(`${item.name} flagged for vendor return`)
                        }}
                      >
                        {flagged ? "Flagged" : "Flag return"}
                      </Button>
                    </div>
                  </div>
                )
              })}
              {expiringItems.length === 0 && (
                <p className="text-sm text-muted-foreground">No batches expiring in the next 60 days.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Critical Reorder</CardTitle>
              <CardAction className="flex items-center gap-1.5">
                <Badge variant="destructive">{lowStockItems.length} items</Badge>
                <Button variant="ghost" size="xs" asChild>
                  <Link href={`${base}/inventory`}>View all</Link>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {lowStockItems.slice(0, 4).map((item) => {
                const ordered = !!orderedIds[item.id]
                const isZero = availableStock(item, TODAY) === 0
                return (
                  <div
                    key={`${item.id}-${item.branchId}`}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-xl border p-3",
                      isZero ? "border-rose-500/40 bg-rose-500/10" : "bg-muted/30"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{item.name}</p>
                      <p className={cn("font-mono text-xs", isZero ? "text-rose-600 dark:text-rose-400" : "text-muted-foreground")}>
                        {availableStock(item, TODAY)} / {item.reorderLevel} {item.unit}
                      </p>
                    </div>
                    <Button
                      size="xs"
                      variant={ordered ? "secondary" : isZero ? "default" : "outline"}
                      disabled={ordered}
                      onClick={() => {
                        setOrderedIds((prev) => ({ ...prev, [item.id]: true }))
                        toast.success(`PO raised for ${item.name}`, {
                          description: `${item.reorderLevel * 3} ${item.unit} from ${item.supplier}`,
                        })
                      }}
                    >
                      {ordered ? "Ordered" : "Order"}
                    </Button>
                  </div>
                )
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Retail POS Today</CardTitle>
              <CardAction>
                <Button variant="ghost" size="xs" asChild>
                  <Link href={`${base}/reports`}>View all</Link>
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent className="space-y-3">
              <div>
                <p className="text-2xl font-bold tracking-tight text-sky-700 dark:text-sky-400 tabular-nums">
                  {formatINR(retailStats.sales)}
                </p>
                <p className="text-xs text-muted-foreground">{retailStats.kits} OTC skincare &amp; sunscreen kits sold</p>
              </div>
              <Button size="sm" variant="outline" className="w-full" onClick={() => setRetailOpen(true)}>
                <ShoppingBag /> New OTC Retail Sale
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ThermometerSnowflake className="size-4 text-sky-500" />
                Cold-Chain &amp; Narcotic Log
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              <div className="flex items-center justify-between rounded-lg border bg-emerald-500/10 px-3 py-2">
                <span>Biologics Fridge (2–8°C)</span>
                <Badge variant="secondary" className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
                  4.2°C · OK
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2">
                <span>Injectable Vial Audit</span>
                <span className="font-medium text-muted-foreground">Verified 10:00 AM</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={scanOpen} onOpenChange={setScanOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Scan Batch / Barcode</DialogTitle>
            <DialogDescription>Verify batch number and expiry before dispensing injectables or topical kits.</DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Input value={batchCode} onChange={(e) => setBatchCode(e.target.value)} placeholder="Scan or enter batch code…" />
            <p className="text-xs text-muted-foreground">Matched: Minoxidil 5% Solution · Exp 18 Mar 2027 · Stock OK</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setScanOpen(false)}>Close</Button>
            <Button
              onClick={() => {
                setScanOpen(false)
                toast.success(`Batch ${batchCode} verified`, { description: "Safe to dispense · Cold-chain intact" })
              }}
            >
              Verify Batch
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={retailOpen} onOpenChange={setRetailOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Quick Retail POS (OTC)</DialogTitle>
            <DialogDescription>Sell over-the-counter skincare, sunscreen, or haircare kits directly from pharmacy.</DialogDescription>
          </DialogHeader>
          <div className="max-h-[55dvh] space-y-2 overflow-y-auto py-2">
            {retailCatalog.map((item) => (
              <div key={`${item.id}-${item.branchId}`} className="flex items-center justify-between rounded-lg border p-2.5 text-sm">
                <div>
                  <p className="font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {formatINR(item.price)} · {availableStock(item, TODAY)} {item.unit} left
                  </p>
                </div>
                <Button
                  size="xs"
                  onClick={() => {
                    setOtcExtra((prev) => ({ count: prev.count + 1, amount: prev.amount + item.price }))
                    toast.success(`Sold 1x ${item.name}`, { description: `${formatINR(item.price)} added to Retail POS` })
                    setRetailOpen(false)
                  }}
                >
                  Sell 1
                </Button>
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRetailOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
