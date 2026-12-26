"use client"

import { useMemo, useState } from "react"
import type { ColDef, GridOptions, ICellRendererParams } from "ag-grid-community"
import { Select } from "@mantine/core"
import { CircleCheck, LayoutGrid, Package, Pencil, Plus, Power, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { DataGrid } from "@/components/data-grid"
import { inrFormatter } from "@/components/grid-cells"
import { PlanDialog } from "@/components/modules/admin/plan-dialog"
import { editablePrice, NO_PRICE, PRICE_GRID, PriceFilter, priceMatches, TwoLines } from "@/components/modules/admin/price-table"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { removePlan, savePlan, useClinicSetup } from "@/components/use-clinic-setup"
import { BigButton, OneScreen, StatStrip, TONES } from "@/components/workbench"
import { branchName, inFilter, packages } from "@/lib/data"
import { formatINR } from "@/lib/format"
import { planTax, separatePrice, VALID_MONTHS } from "@/lib/packages"
import type { Branch, PackagePlan, Procedure } from "@/lib/types"
import { cn } from "@/lib/utils"

type Group = "all" | "on" | "off"

interface Row {
  id: string
  name: string
  price: number
  plan: PackagePlan
  treatments: string
  separate: number
  /** Percent. */
  off: number
  total: number
  months: number
  soldAt: string
  sold: number
  problem: string
}

function rowOf(plan: PackagePlan, procedures: Procedure[], branchList: Branch[]): Row {
  const procs = plan.items.map((i) => procedures.find((p) => p.id === i.procedureId))
  const separate = separatePrice(plan.items)
  const closed = procs.find((p) => !p?.active)?.name
  // Branches that should sell it but do not do all of its treatments.
  const missing = branchList.filter((b) => b.status === "Active" && (!plan.branchIds || plan.branchIds.includes(b.id)) && plan.items.some((i) => b.notOffered?.includes(i.procedureId)))
  return {
    id: plan.id,
    name: plan.name,
    price: plan.price,
    plan,
    treatments: plan.items.map((i, n) => `${i.sessions} × ${procs[n]?.name}`).join(", "),
    separate,
    off: plan.price < separate ? Math.round((1 - plan.price / separate) * 100) : 0,
    total: plan.price + planTax(plan.items, plan.price),
    months: plan.months,
    soldAt: plan.branchIds?.map(branchName).join(", ") ?? "Every branch",
    sold: packages.filter((p) => p.planId === plan.id).length,
    problem: closed ? `Cannot be sold: ${closed} is not bookable now` : missing.length ? `Not sold at ${missing.map((b) => b.name).join(", ")}: a treatment is not done there` : "",
  }
}

const GRID: GridOptions<Row> = { ...PRICE_GRID, getRowId: (p) => p.data.id }

function PackageCell({ data }: ICellRendererParams<Row>) {
  if (!data) return null
  return (
    <TwoLines
      icon={
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", data.plan.active ? TONES.blue : "bg-muted text-muted-foreground")}>
          <Package className="size-4" />
        </span>
      }
      name={data.name}
      sub={data.problem ? <span className="text-amber-700">{data.problem}</span> : data.sold ? `Sold ${data.sold} ${data.sold === 1 ? "time" : "times"}` : "Not sold yet"}
    />
  )
}

const TreatmentsCell = ({ data }: ICellRendererParams<Row>) =>
  data && (
    <div className="flex h-full items-center">
      <span className="line-clamp-2 leading-[1.35] whitespace-normal">{data.treatments}</span>
    </div>
  )

const PriceCell = ({ data }: ICellRendererParams<Row>) =>
  data && (
    <div className="flex h-full flex-col justify-center leading-tight tabular-nums">
      <span className="font-semibold">{formatINR(data.price)}</span>
      {data.off > 0 && (
        <span className="mt-0.5 text-[11px] text-muted-foreground">
          <s>{formatINR(data.separate)}</s> <span className="font-medium text-emerald-700">{data.off}% off</span>
        </span>
      )}
    </div>
  )

function OnSaleCell({ data }: ICellRendererParams<Row>) {
  if (!data) return null
  return (
    <div className="flex h-full items-center">
      <Switch
        size="sm"
        checked={data.plan.active}
        aria-label={`${data.name} is on sale`}
        onCheckedChange={(active) => {
          savePlan({ ...data.plan, active })
          toast.success(`${data.name} ${active ? "is on sale" : "is off sale"}`, { description: active ? undefined : "Patients who bought it keep their sessions." })
        }}
      />
    </div>
  )
}

function deletePlan({ id, name }: Row) {
  const undo = removePlan(id)
  toast.success(`${name} deleted`, { description: "Patients who bought it keep their sessions.", action: { label: "Undo", onClick: undo } })
}

export function PackageCatalogModule() {
  const { plans, procedures } = useClinicSetup()
  const { branch, branchList } = useBranch()
  const [group, setGroup] = useState<Group>("all")
  const [dialog, setDialog] = useState<{ plan?: PackagePlan } | null>(null)
  const [treatment, setTreatment] = useState<string | null>(null)
  const [price, setPrice] = useState(NO_PRICE)
  const [months, setMonths] = useState<string | null>(null)

  // The branch chosen in the header.
  const here = useMemo(() => plans.filter((p) => !p.branchIds || p.branchIds.some((id) => inFilter(id, branch))), [plans, branch])
  const on = here.filter((p) => p.active).length
  const rows = useMemo(
    () =>
      here
        .filter((p) => (group === "all" || p.active === (group === "on")) && (!treatment || p.items.some((i) => i.procedureId === treatment)) && priceMatches(p.price, price) && (!months || p.months === Number(months)))
        .map((p) => rowOf(p, procedures, branchList)),
    [here, group, treatment, price, months, procedures, branchList]
  )
  const filtered = !!treatment || !!months || price.from !== "" || (price.compare === "between" && price.to !== "")

  const cols = useMemo<ColDef<Row>[]>(
    () => [
      { field: "name", headerName: "Package", pinned: "left", width: 235, minWidth: 235, flex: 0, cellRenderer: PackageCell, tooltipValueGetter: (p) => p.data && [p.data.name, p.data.problem || p.data.plan.notes].filter(Boolean).join(": ") },
      { field: "treatments", headerName: "Treatments", minWidth: 200, flex: 2, cellRenderer: TreatmentsCell, tooltipField: "treatments" },
      { field: "price", ...editablePrice<Row>((r) => savePlan({ ...r.plan, price: r.price })), cellRenderer: PriceCell, minWidth: 145 },
      { field: "separate", headerName: "Price separately", hide: true, context: { exportHidden: true } },
      { field: "off", headerName: "Discount %", hide: true, context: { exportHidden: true } },
      { field: "total", headerName: "With tax", valueFormatter: inrFormatter, minWidth: 95 },
      { field: "months", headerName: "Valid for", valueFormatter: (p) => `${p.value} ${p.value === 1 ? "month" : "months"}`, minWidth: 104 },
      { field: "soldAt", headerName: "Sold at", tooltipField: "soldAt", minWidth: 116 },
      { colId: "active", headerName: "On sale", valueGetter: (p) => (p.data?.plan.active ? "Yes" : "No"), cellRenderer: OnSaleCell, minWidth: 85 },
      {
        colId: "view",
        headerName: "",
        pinned: "right",
        width: 82,
        minWidth: 82,
        flex: 0,
        sortable: false,
        resizable: false,
        cellRenderer: ({ data }: ICellRendererParams<Row>) =>
          data && (
            <div className="-mx-2 flex h-full items-center">
              <Button variant="ghost" size="icon-sm" aria-label={`Edit ${data.name}`} onClick={() => setDialog({ plan: data.plan })}>
                <Pencil />
              </Button>
              <Button variant="ghost" size="icon-sm" aria-label={`Delete ${data.name}`} onClick={() => deletePlan(data)}>
                <Trash2 />
              </Button>
            </div>
          ),
      },
    ],
    []
  )

  // Only treatments that are in some package.
  const treatmentOptions = procedures.filter((p) => plans.some((plan) => plan.items.some((i) => i.procedureId === p.id))).map((p) => ({ value: p.id, label: p.name }))
  const filters = (
    <>
      <Select size="xs" className="w-40" aria-label="Treatment" placeholder="Any treatment" searchable clearable nothingFoundMessage="Nothing found" data={treatmentOptions} value={treatment} onChange={setTreatment} />
      <PriceFilter value={price} onChange={setPrice} />
      <Select size="xs" className="w-30" aria-label="Valid for" placeholder="Any validity" clearable data={VALID_MONTHS} value={months} onChange={setMonths} />
      {filtered && (
        <Button
          variant="ghost"
          size="sm"
          className="text-[13px]!"
          onClick={() => {
            setTreatment(null)
            setPrice(NO_PRICE)
            setMonths(null)
          }}
        >
          <X /> Clear
        </Button>
      )}
    </>
  )

  return (
    <OneScreen title="Package catalog">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <StatStrip<Group>
          label="Show"
          value={group}
          onChange={setGroup}
          stats={[
            { id: "all", label: "All packages", hint: "Every package you have made", icon: LayoutGrid, tone: "blue", value: here.length },
            { id: "on", label: "On sale", hint: "Can be sold to patients", icon: CircleCheck, tone: "emerald", value: on },
            { id: "off", label: "Off sale", hint: "Switched off for now", icon: Power, tone: "rose", value: here.length - on },
          ]}
        />
        <BigButton main icon={Plus} onClick={() => setDialog({})}>
          Create package
        </BigButton>
      </div>
      <DataGrid fill gridOptions={GRID} rowData={rows} toolbar={filters} columnDefs={cols} exportName="packages" searchPlaceholder="Search package or treatment…" />
      {dialog && <PlanDialog plan={dialog.plan} onClose={() => setDialog(null)} />}
    </OneScreen>
  )
}
