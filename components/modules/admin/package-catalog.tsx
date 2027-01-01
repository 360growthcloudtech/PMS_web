"use client"

import { useMemo, useState } from "react"
import type { ColDef, GridOptions, ICellRendererParams } from "ag-grid-community"
import { Select } from "@mantine/core"
import { CircleCheck, LayoutGrid, Package, Pencil, Plus, Power, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { DataGrid } from "@/components/data-grid"
import { FormDialog } from "@/components/form-dialog"
import { inrFormatter } from "@/components/grid-cells"
import { PlanDialog } from "@/components/modules/admin/plan-dialog"
import { editablePrice, NO_PRICE, PRICE_GRID, PriceFilter, priceMatches, TwoLines } from "@/components/modules/admin/price-table"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { Unready } from "@/components/unready"
import { BigButton, OneScreen, StatStrip, TONES } from "@/components/workbench"
import { act } from "@/lib/act"
import { api } from "@/lib/api/client"
import type { Branch, PackagePlan, Treatment } from "@/lib/api/clinic"
import { branchList, categoryList, change, packagePlanList, treatmentList } from "@/lib/clinic-data"
import { useShared } from "@/lib/api/list"
import { formatINR } from "@/lib/format"
import { photoUrl } from "@/lib/photo"
import { byId, packageTax, separatePrice, type TreatmentsById } from "@/lib/treatments"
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
  problem: string
}

function rowOf(plan: PackagePlan, treatments: TreatmentsById, branches: Branch[]): Row {
  const separate = separatePrice(plan.treatments, treatments)
  const hidden = plan.treatments.map((t) => treatments.get(t.treatmentId)).find((t) => t && !t.isBookable)
  // Branches that should sell it but do not do all of its treatments.
  const missing = branches.filter((b) => b.isOpen && (!plan.branchIds.length || plan.branchIds.includes(b.id)) && plan.treatments.some((t) => !treatments.get(t.treatmentId)?.branchIds.includes(b.id)))
  return {
    id: plan.id,
    name: plan.name,
    price: plan.price,
    plan,
    treatments: plan.treatments.map((t) => `${t.sessions} × ${treatments.get(t.treatmentId)?.name ?? "Deleted treatment"}`).join(", "),
    separate,
    off: plan.price < separate ? Math.round((1 - plan.price / separate) * 100) : 0,
    total: plan.price + packageTax(plan.treatments, plan.price, treatments),
    months: plan.validMonths,
    soldAt: branches.filter((b) => plan.branchIds.includes(b.id)).map((b) => b.name).join(", ") || "Every branch",
    problem: hidden ? `Cannot be sold: ${hidden.name} is not bookable now` : missing.length ? `Not sold at ${missing.map((b) => b.name).join(", ")}: a treatment is not done there` : "",
  }
}

const NONE: never[] = []
const setPriceOf = ({ id, price }: Row) => change(api.packagePlans.setPrice({ id, packagePriceRequest: { price } }), packagePlanList)

const GRID: GridOptions<Row> = { ...PRICE_GRID, getRowId: (p) => p.data.id }

function PackageCell({ data }: ICellRendererParams<Row>) {
  if (!data) return null
  return (
    <TwoLines
      icon={
        <span className={cn("grid size-9 shrink-0 place-items-center overflow-hidden rounded-xl", data.plan.isOnSale ? TONES.blue : "bg-muted text-muted-foreground")}>
          {/* eslint-disable-next-line @next/next/no-img-element -- comes from the photo storage, already small */}
          {data.plan.photo ? <img src={photoUrl(data.plan.photo)} alt="" loading="lazy" className={cn("size-full object-cover", !data.plan.isOnSale && "opacity-50")} /> : <Package className="size-4" />}
        </span>
      }
      name={data.name}
      sub={data.problem ? <span className="text-amber-700">{data.problem}</span> : data.plan.notes}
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
        checked={data.plan.isOnSale}
        aria-label={`${data.name} is on sale`}
        onCheckedChange={(isOnSale) =>
          void act(change(api.packagePlans.setOnSale({ id: data.id, onSaleRequest: { isOnSale } }), packagePlanList), `${data.name} ${isOnSale ? "is on sale" : "is off sale"}`, isOnSale ? undefined : "Patients who bought it keep their sessions.")
        }
      />
    </div>
  )
}

function DeletePlanDialog({ plan, onClose }: { plan: PackagePlan; onClose: () => void }) {
  return (
    <FormDialog
      className="sm:max-w-md"
      icon={Trash2}
      title={`Delete ${plan.name}?`}
      description="It can no longer be sold."
      submit="Delete"
      onClose={onClose}
      onSubmit={async () => {
        await change(api.packagePlans.remove({ id: plan.id }), packagePlanList)
        toast.success(`${plan.name} deleted`)
        onClose()
      }}
    >
      <p className="text-[13px] text-muted-foreground">Patients who bought it keep their sessions.</p>
    </FormDialog>
  )
}

export function PackageCatalogModule() {
  const plansNow = useShared(packagePlanList)
  const treatmentsNow = useShared(treatmentList)
  const branchesNow = useShared(branchList)
  const categoriesNow = useShared(categoryList)
  const plans = plansNow.data ?? NONE
  const all: Treatment[] = treatmentsNow.data ?? NONE
  const branches = branchesNow.data ?? NONE
  const [branch, setBranch] = useState<string | null>(null)
  const [group, setGroup] = useState<Group>("all")
  const [dialog, setDialog] = useState<{ plan?: PackagePlan; isDelete?: boolean } | null>(null)
  const [treatment, setTreatment] = useState<string | null>(null)
  const [price, setPrice] = useState(NO_PRICE)
  const [months, setMonths] = useState<string | null>(null)

  const here = useMemo(() => plans.filter((p) => !branch || !p.branchIds.length || p.branchIds.includes(branch)), [plans, branch])
  const on = here.filter((p) => p.isOnSale).length
  const rows = useMemo(() => {
    const known = byId(all)
    return here
      .filter((p) => (group === "all" || p.isOnSale === (group === "on")) && (!treatment || p.treatments.some((t) => t.treatmentId === treatment)) && priceMatches(p.price, price) && (!months || p.validMonths === Number(months)))
      .map((p) => rowOf(p, known, branches))
  }, [here, group, treatment, price, months, all, branches])
  const filtered = !!branch || !!treatment || !!months || price.from !== "" || (price.compare === "between" && price.to !== "")

  const cols = useMemo<ColDef<Row>[]>(
    () => [
      { field: "name", headerName: "Package", pinned: "left", width: 235, minWidth: 235, flex: 0, cellRenderer: PackageCell, tooltipValueGetter: (p) => p.data && [p.data.name, p.data.problem || p.data.plan.notes].filter(Boolean).join(": ") },
      { field: "treatments", headerName: "Treatments", minWidth: 200, flex: 2, cellRenderer: TreatmentsCell, tooltipField: "treatments" },
      { field: "price", ...editablePrice<Row>(setPriceOf), cellRenderer: PriceCell, minWidth: 145 },
      { field: "separate", headerName: "Price separately", hide: true, context: { exportHidden: true } },
      { field: "off", headerName: "Discount %", hide: true, context: { exportHidden: true } },
      { field: "total", headerName: "With tax", valueFormatter: inrFormatter, minWidth: 95 },
      { field: "months", headerName: "Valid for", valueFormatter: (p) => `${p.value} ${p.value === 1 ? "month" : "months"}`, minWidth: 104 },
      { field: "soldAt", headerName: "Sold at", tooltipField: "soldAt", minWidth: 116 },
      { colId: "active", headerName: "On sale", valueGetter: (p) => (p.data?.plan.isOnSale ? "Yes" : "No"), cellRenderer: OnSaleCell, minWidth: 85 },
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
              <Button variant="ghost" size="icon-sm" aria-label={`Delete ${data.name}`} onClick={() => setDialog({ plan: data.plan, isDelete: true })}>
                <Trash2 />
              </Button>
            </div>
          ),
      },
    ],
    []
  )

  const waiting = [plansNow, treatmentsNow, branchesNow, categoriesNow]
  if (waiting.some((w) => !w.data)) return <Unready title="Packages" problem={waiting.find((w) => w.problem)?.problem} retry={() => [packagePlanList, treatmentList, branchList, categoryList].forEach((list) => void list.reload())} />

  // Only treatments that are in some package.
  const treatmentOptions = all.filter((t) => plans.some((plan) => plan.treatments.some((x) => x.treatmentId === t.id))).map((p) => ({ value: p.id, label: p.name }))
  const monthOptions = [...new Set(plans.map((p) => p.validMonths))].sort((a, b) => a - b).map((m) => ({ value: String(m), label: m === 1 ? "1 month" : `${m} months` }))
  const filters = (
    <>
      {branches.length > 1 && <Select size="xs" className="w-36" aria-label="Branch" placeholder="Every branch" clearable data={branches.map((b) => ({ value: b.id, label: b.name }))} value={branch} onChange={setBranch} />}
      <Select size="xs" className="w-40" aria-label="Treatment" placeholder="Any treatment" searchable clearable nothingFoundMessage="Nothing found" data={treatmentOptions} value={treatment} onChange={setTreatment} />
      <PriceFilter value={price} onChange={setPrice} />
      <Select size="xs" className="w-30" aria-label="Valid for" placeholder="Any validity" clearable data={monthOptions} value={months} onChange={setMonths} />
      {filtered && (
        <Button
          variant="ghost"
          size="sm"
          className="text-[13px]!"
          onClick={() => {
            setBranch(null)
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
    <OneScreen title="Packages">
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
      {dialog?.plan && dialog.isDelete ? <DeletePlanDialog plan={dialog.plan} onClose={() => setDialog(null)} /> : dialog && <PlanDialog plan={dialog.plan} plans={plans} treatments={all} categories={categoriesNow.data ?? NONE} branches={branches} onClose={() => setDialog(null)} />}
    </OneScreen>
  )
}
