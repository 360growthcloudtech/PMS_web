"use client"

import { useState } from "react"
import { Autocomplete, Checkbox, type ComboboxItem, NumberInput, Select, Textarea, TextInput } from "@mantine/core"
import { DatePickerInput, MonthPickerInput } from "@mantine/dates"
import dayjs from "dayjs"
import { Boxes, CircleCheck, PackageMinus, PackagePlus, Pencil, Plus, Search, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { FormDialog, inDialog } from "@/components/form-dialog"
import { ItemIcon } from "@/components/modules/admin/item-icon"
import { newId, saveItem, stockIn, stockOut, useClinicSetup } from "@/components/use-clinic-setup"
import { Button } from "@/components/ui/button"
import { branchName, inBranch, isSeveral, oneBranchOf, TODAY } from "@/lib/data"
import { formatDate, formatINR } from "@/lib/format"
import { type CatalogItem, DRUG_FORMS, drugForm, ITEM_CATALOG } from "@/lib/item-catalog"
import { availableStock, isExpired, ITEM_TYPES, stockKey, takeStock, typeOf, type ItemType } from "@/lib/stock"
import type { InventoryItem, StockMove } from "@/lib/types"
import { cn } from "@/lib/utils"

/** Only drugs must carry a batch number and an expiry. */
const isDrug = (category?: InventoryItem["category"]) => !!category && typeOf(category) === "Drugs"
const suppliersOf = (inventory: InventoryItem[]) => [...new Set(inventory.map((i) => i.supplier).filter(Boolean))].sort()
const UNITS = ["strip", "tube", "bottle", "vial", "ampoule", "syringe", "kit", "pack", "pair", "piece"]
const OUT_TYPES: StockMove["type"][] = ["Sold", "Used in clinic", "Expired", "Damaged", "Returned to supplier", "Count difference"]

const money = { prefix: "₹", thousandSeparator: ",", thousandsGroupStyle: "lakh", min: 0, allowNegative: false, decimalScale: 2, hideControls: true, placeholder: "₹0" } as const
const whole = { min: 1, allowDecimal: false, allowNegative: false } as const

/** Medicine expires at the end of the month printed on the pack. */
function ExpiryInput({ value, onChange, ...props }: { value: string | null; onChange: (date: string | null) => void; label?: string; size?: "xs" | "sm"; "aria-label"?: string }) {
  return <MonthPickerInput {...props} clearable placeholder="Month, year" valueFormat="MMM YYYY" minDate={TODAY} defaultDate={TODAY} value={value} onChange={(d) => onChange(d && dayjs(d).endOf("month").format("YYYY-MM-DD"))} popoverProps={inDialog} />
}

/** Items as a list; names the branch when several are on screen. */
const itemOptions = (items: InventoryItem[], showBranch: boolean) => items.map((i) => ({ value: stockKey(i), label: `${i.name}${showBranch ? ` · ${branchName(i.branchId)}` : ""} (${availableStock(i, TODAY)} ${i.unit})` }))

/** Everything we know an item by: our own list first, then the ready-made one. */
const knownItems = (inventory: InventoryItem[]) => [...new Map([...ITEM_CATALOG, ...inventory].map((i) => [i.name.toLowerCase(), i as CatalogItem])).values()].sort((a, b) => a.name.localeCompare(b.name))
const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
/** A custom item starts empty, so nobody saves a guess. */
const BLANK: CatalogItem = { name: "", category: "Medicine", unit: "", drug: { form: "", strength: "", prescribe: true, instructions: "" } }

export function ItemDialog({ item, name: startName = "", branchId, onClose, onSaved }: { item?: InventoryItem; /** Name typed before opening. */ name?: string; branchId?: string; onClose: () => void; /** Without `addStock` choices when opened from Add stock. */ onSaved: (item: InventoryItem, addStock: boolean) => void }) {
  const { inventory } = useClinicSetup()
  const { branch, branchList } = useBranch()
  const known = knownItems(inventory)
  const details = (i: CatalogItem) => ({
    manufacturer: i.manufacturer ?? "",
    unit: i.unit,
    type: typeOf(i.category),
    category: i.category,
    counter: i.category === "Retail",
    form: drugForm(i),
    strength: i.drug?.strength ?? "",
    prescribe: i.drug?.prescribe ?? true,
    instructions: i.drug?.instructions ?? "",
  })
  const start = item ?? known.find((i) => sameName(i.name, startName))
  const [form, setForm] = useState({
    name: start?.name ?? startName,
    sku: item?.sku ?? "",
    branchId: item?.branchId ?? branchId ?? (oneBranchOf(branch)),
    supplier: item?.supplier ?? "",
    price: (item?.price || "") as number | string,
    gst: item?.gst == null ? null : String(item.gst),
    reorderLevel: (item?.reorderLevel ?? "") as number | string,
    ...details(start ?? BLANK),
  })
  /** Chosen from the list, so its details are filled in and shown as text. */
  const [filled, setFilled] = useState(!item && !!start)
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))
  const name = form.name.trim()
  const drugs = form.type === "Drugs"
  const exists = inventory.some((i) => i.id !== item?.id && i.branchId === form.branchId && sameName(i.name, name))
  const problem = !name ? "Enter the item name" : exists ? `${branchName(form.branchId)} already has this item. Use Add stock to add more.` : drugs && !form.form ? "Choose the drug type" : !form.unit.trim() ? "Enter the stocking unit" : ""

  const save = (addStock: boolean) => {
    const next: InventoryItem = {
      stock: 0,
      expiry: "",
      batches: [],
      unitCost: 0,
      ...item,
      // The same product keeps one id across branches, so procedures can find it everywhere.
      id: item?.id ?? inventory.find((i) => sameName(i.name, name))?.id ?? newId("IN"),
      name,
      category: drugs && form.counter ? "Retail" : form.category,
      unit: form.unit.trim(),
      sku: form.sku.trim(),
      branchId: form.branchId,
      supplier: form.supplier.trim(),
      manufacturer: form.manufacturer.trim() || undefined,
      price: Number(form.price) || 0,
      gst: form.gst == null ? undefined : Number(form.gst),
      reorderLevel: Number(form.reorderLevel) || 0,
      drug: drugs ? { form: form.form, strength: form.strength.trim(), prescribe: form.prescribe, instructions: form.instructions.trim() } : undefined,
    }
    saveItem(next)
    toast.success(item ? `${name} updated` : `${name} added`)
    onSaved(next, addStock)
  }

  const names = known.map((i) => i.name)
  const inList = known.some((i) => i.name === form.name)
  const facts = [
    ["Manufacturer", form.manufacturer],
    ["Stocking unit", form.unit],
    ["Item type", form.type],
    ...(drugs ? [["Drug type", form.form], ["Strength", form.strength]] : [["Category", form.category]]),
  ].filter(([, v]) => v)
  const fromAddStock = !!branchId

  return (
    <FormDialog
      icon={Boxes}
      title={item ? "Edit item" : "New item"}
      description={item ? branchName(item.branchId) : "Choose from the list, or type your own. Stock is added in the next step."}
      problem={problem}
      submit={item ? "Save changes" : fromAddStock ? "Save item" : "Save and add stock"}
      onSubmit={() => save(!item && !fromAddStock)}
      secondary={item || fromAddStock ? undefined : { label: "Save item", onClick: () => save(false) }}
      onClose={onClose}
    >
      <Autocomplete
        label="Item name"
        required
        placeholder="Search a medicine or product, e.g. Mintop"
        leftSection={<Search className="size-4" />}
        // Whatever is typed is offered too, as an item of our own.
        data={!name || inList ? names : [...names, form.name]}
        limit={item ? 0 : 50}
        maxDropdownHeight={260}
        filter={({ options, search }) => {
          const words = search.toLowerCase().split(/\s+/).filter(Boolean)
          return (options as ComboboxItem[]).filter((o) => {
            const text = `${o.value} ${known.find((i) => i.name === o.value)?.manufacturer ?? ""}`.toLowerCase()
            return words.every((w) => text.includes(w))
          })
        }}
        renderOption={({ option }) => {
          const i = known.find((x) => x.name === option.value)
          if (!i) return <span className="flex items-center gap-2 font-medium text-primary"><Plus className="size-4" /> Add “{option.value.trim()}” as a custom item</span>
          return (
            <span className="flex min-w-0 items-center gap-2.5">
              <ItemIcon category={i.category} className="size-8 rounded-lg" />
              <span className="min-w-0 leading-tight">
                <span className="block truncate font-medium">{i.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{[i.drug?.form ?? i.category, i.drug?.strength, i.manufacturer].filter(Boolean).join(" · ")}</span>
              </span>
            </span>
          )
        }}
        value={form.name}
        onChange={(v) => set({ name: v })}
        onOptionSubmit={(v) => {
          const i = known.find((x) => x.name === v)
          setFilled(!!i)
          // The last choice's maker and strength do not belong to a custom item.
          if (i || filled) set(details(i ?? BLANK))
        }}
        comboboxProps={inDialog}
      />

      {filled ? (
        <section className="rounded-xl border border-primary/25 bg-primary/5 p-3">
          <div className="mb-2 flex items-center gap-3">
            <ItemIcon category={form.category} />
            <p className="flex min-w-0 flex-1 items-center gap-1.5 text-[13px] font-medium">
              <CircleCheck className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" /> Filled in from the list
            </p>
            <Button variant="outline" size="sm" className="text-[13px]!" onClick={() => setFilled(false)}>
              <Pencil /> Change
            </Button>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="text-[13px] font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Select
            label="Item type"
            required
            allowDeselect={false}
            data={Object.keys(ITEM_TYPES)}
            value={form.type}
            onChange={(v) => {
              const type = v as ItemType
              const drug = DRUG_FORMS[form.form]
              set({ type, category: type === "Drugs" ? (drug?.category ?? "Medicine") : ITEM_TYPES[type][0], ...(!item && { unit: type === "Drugs" ? (drug?.unit ?? "") : "piece" }) })
            }}
            comboboxProps={inDialog}
          />
          {drugs ? (
            <Select label="Drug type" required placeholder="Tablet, cream…" allowDeselect={false} searchable data={Object.keys(DRUG_FORMS)} value={form.form || null} onChange={(v) => v && set({ form: v, category: DRUG_FORMS[v].category, ...(!item && { unit: DRUG_FORMS[v].unit }) })} comboboxProps={inDialog} />
          ) : (
            <Select label="Category" allowDeselect={false} disabled={ITEM_TYPES[form.type].length === 1} data={ITEM_TYPES[form.type]} value={form.category} onChange={(v) => v && set({ category: v as InventoryItem["category"] })} comboboxProps={inDialog} />
          )}
          <Autocomplete label="Manufacturer" placeholder="Choose or type a new one" data={[...new Set(known.map((i) => i.manufacturer).filter((m) => m != null))].sort()} value={form.manufacturer} onChange={(manufacturer) => set({ manufacturer })} comboboxProps={inDialog} />
          {drugs && <TextInput label="Strength" placeholder="e.g. 100 mg, 1% w/w" value={form.strength} onChange={(e) => set({ strength: e.currentTarget.value })} />}
          <Autocomplete label="Stocking unit" required placeholder="strip, tube, bottle…" description="The unit you give to patients" inputWrapperOrder={["label", "input", "description"]} data={UNITS} value={form.unit} onChange={(unit) => set({ unit })} comboboxProps={inDialog} />
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <NumberInput label="Retail price" {...money} placeholder="Empty if not sold" description={`${form.unit.trim() ? `Per ${form.unit.trim()}, before` : "Before"} GST`} inputWrapperOrder={["label", "input", "description"]} value={form.price} onChange={(price) => set({ price })} />
        <Select label="Tax" placeholder="Choose GST" clearable data={[{ value: "0", label: "No GST" }, { value: "5", label: "GST 5%" }, { value: "18", label: "GST 18%" }]} value={form.gst} onChange={(gst) => set({ gst })} comboboxProps={inDialog} />
        <NumberInput label="Reorder level" {...whole} min={0} placeholder="0" description="Warn when stock falls to this" inputWrapperOrder={["label", "input", "description"]} value={form.reorderLevel} onChange={(reorderLevel) => set({ reorderLevel })} />
        <TextInput label="Item code" placeholder="e.g. INV392" value={form.sku} onChange={(e) => set({ sku: e.currentTarget.value })} />
        <Autocomplete label="Usual supplier" placeholder="Choose or type" data={suppliersOf(inventory)} value={form.supplier} onChange={(supplier) => set({ supplier })} comboboxProps={inDialog} />
        <Select label="Branch" disabled={!!item || fromAddStock} allowDeselect={false} data={branchList.map((b) => ({ value: b.id, label: b.name }))} value={form.branchId} onChange={(v) => v && set({ branchId: v })} comboboxProps={inDialog} />
      </div>

      {drugs && (
        <fieldset className="space-y-3 rounded-xl border bg-muted/30 p-3">
          <legend className="px-1 text-sm font-medium">Drug details</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <Checkbox label="We prescribe this" description="Doctors see it while writing a prescription" checked={form.prescribe} onChange={(e) => set({ prescribe: e.currentTarget.checked })} />
            <Checkbox label="Sold over the counter" description="Listed in Pharmacy's quick sale" checked={form.counter} onChange={(e) => set({ counter: e.currentTarget.checked })} />
          </div>
          {form.prescribe && <Textarea label="Instructions" description="Added to the prescription's advice for the patient" placeholder="e.g. Apply a thin layer at night on clean, dry skin" autosize minRows={2} value={form.instructions} onChange={(e) => set({ instructions: e.currentTarget.value })} />}
        </fieldset>
      )}
    </FormDialog>
  )
}

interface Line {
  id: string
  /** Stock key of the item. */
  item: string
  batch: string
  expiry: string | null
  qty: number | string
  cost: number | string
}
const lineFor = (i: InventoryItem): Line => ({ id: crypto.randomUUID(), item: stockKey(i), batch: "", expiry: null, qty: "", cost: i.unitCost || "" })
const ROW = "grid grid-cols-2 items-center gap-2 px-3 lg:grid-cols-[minmax(0,1.7fr)_0.9fr_1fr_0.95fr_0.9fr_4.5rem_1.75rem]"

/** Items on the left, the supplier's bill on the right. */
export function StockInDialog({ item, onClose }: { item?: InventoryItem; onClose: () => void }) {
  const { inventory } = useClinicSetup()
  const { branch, branchList } = useBranch()
  const [at, setAt] = useState(item?.branchId ?? (oneBranchOf(branch)))
  const [type, setType] = useState<"All" | ItemType>("All")
  const [search, setSearch] = useState("")
  const [supplier, setSupplier] = useState(item?.supplier ?? "")
  const [billNo, setBillNo] = useState("")
  const [date, setDate] = useState(TODAY)
  const [lines, setLines] = useState<Line[]>(() => (item ? [lineFor(item)] : []))
  const [creating, setCreating] = useState(false)

  const typed = search.trim()
  const words = typed.toLowerCase().split(/\s+/)
  const choices = inBranch(inventory, at)
    .filter((i) => (type === "All" || typeOf(i.category) === type) && words.every((w) => `${i.name} ${i.sku} ${i.manufacturer ?? ""}`.toLowerCase().includes(w)))
    .sort((a, b) => a.name.localeCompare(b.name))
  const itemOf = (l: Line) => inventory.find((i) => stockKey(i) === l.item)
  const setLine = (id: string, patch: Partial<Line>) => setLines(lines.map((l) => (l.id === id ? { ...l, ...patch } : l)))
  const add = (i: InventoryItem) => {
    setLines((ls) => [...ls, lineFor(i)])
    if (!supplier) setSupplier(i.supplier)
  }
  const amount = (l: Line) => (Number(l.qty) || 0) * (Number(l.cost) || 0)
  const total = lines.reduce((s, l) => s + amount(l), 0)

  const problemIn = (l: Line) => {
    const drug = isDrug(itemOf(l)?.category)
    return !(Number(l.qty) > 0) ? "enter the quantity" : drug && !l.batch.trim() ? "enter the batch number" : drug && !l.expiry ? "choose the expiry month" : ""
  }
  const bad = lines.find(problemIn)
  const problem = !lines.length ? "Choose an item from the list" : bad ? `${itemOf(bad)?.name}: ${problemIn(bad)}` : ""

  const save = () => {
    const from = supplier.trim()
    const details = [from, billNo.trim() && `Bill ${billNo.trim()}`].filter(Boolean).join(" · ")
    for (const l of lines) {
      const i = itemOf(l)
      if (i && !i.supplier && from) saveItem({ ...i, supplier: from })
      stockIn(l.item, { no: l.batch.trim().toUpperCase(), expiry: l.expiry ?? "", qty: Number(l.qty), cost: Number(l.cost) || 0 }, details, date)
    }
    toast.success("Stock added", { description: `${lines.length} ${lines.length === 1 ? "item" : "items"}${from ? ` from ${from}` : ""}, ${formatINR(total)}` })
    onClose()
  }

  return (
    <>
      <FormDialog className="sm:max-w-[min(72rem,calc(100vw-2rem))] md:h-[min(42rem,calc(100dvh-2rem))]" bodyClassName="flex flex-col space-y-0 p-0 md:flex-row md:overflow-hidden" icon={PackagePlus} title="Add stock" description="Choose items on the left, then enter what came in" problem={problem} submit="Update stock" onSubmit={save} onClose={onClose}>
        <aside className="flex shrink-0 flex-col border-b bg-muted/30 max-md:h-72 md:w-72 md:border-r md:border-b-0">
          <div className="space-y-2 p-3 pb-2">
            {isSeveral(branch) && <Select size="xs" aria-label="Branch" allowDeselect={false} data={branchList.map((b) => ({ value: b.id, label: b.name }))} value={at} onChange={(v) => v && setAt(v)} comboboxProps={inDialog} />}
            <div role="group" aria-label="Type" className="flex rounded-lg border bg-card p-0.5">
              {(["All", ...Object.keys(ITEM_TYPES)] as (typeof type)[]).map((t) => (
                <button key={t} type="button" aria-pressed={type === t} onClick={() => setType(t)} className={cn("h-6 flex-1 rounded-md px-1.5 text-xs! text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring", type === t && "bg-primary font-medium text-primary-foreground hover:text-primary-foreground")}>
                  {t}
                </button>
              ))}
            </div>
            <TextInput size="xs" aria-label="Search items" placeholder={type === "All" ? "Search items" : `Search in ${type}`} leftSection={<Search className="size-3.5" />} value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
          </div>
          <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">
            {choices.map((i) => {
              const rows = lines.filter((l) => l.item === stockKey(i)).length
              return (
                <li key={stockKey(i)}>
                  <button type="button" title={rows ? "Add another batch" : undefined} onClick={() => add(i)} className={cn("group flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left outline-none hover:bg-card focus-visible:ring-2 focus-visible:ring-ring", rows && "bg-primary/10")}>
                    <ItemIcon category={i.category} className="size-8 rounded-lg" />
                    <span className="min-w-0 flex-1 leading-tight">
                      <span className="block truncate text-[13px] font-medium">{i.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {availableStock(i, TODAY)} {i.unit} in stock
                      </span>
                    </span>
                    <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-xs font-semibold", rows ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground")}>{rows || <Plus className="size-3.5" />}</span>
                  </button>
                </li>
              )
            })}
            {!choices.length && <li className="px-2 py-6 text-center text-[13px] text-muted-foreground">{typed ? `“${typed}” is not in this branch's list.` : "No items here yet."}</li>}
          </ul>
          <div className="border-t p-2">
            <button type="button" onClick={() => setCreating(true)} className="flex w-full items-center gap-2 rounded-lg border border-dashed border-primary/40 px-2.5 py-2 text-left text-[13px]! font-medium text-primary outline-none hover:bg-primary/10 focus-visible:ring-2 focus-visible:ring-ring">
              <Plus className="size-4 shrink-0" />
              <span className="truncate">{typed ? `Add “${typed}” as a new item` : "New item, not in this list"}</span>
            </button>
          </div>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col">
          <div className="grid gap-3 border-b p-3 sm:grid-cols-[1.4fr_1fr_1fr]">
            <Autocomplete size="xs" label="Supplier" placeholder="Optional, choose or type" data={suppliersOf(inventory)} value={supplier} onChange={setSupplier} comboboxProps={inDialog} />
            <TextInput size="xs" label="Supplier's bill no." placeholder="Optional" value={billNo} onChange={(e) => setBillNo(e.currentTarget.value)} />
            <DatePickerInput size="xs" label="Added on" valueFormat="DD MMM YYYY" maxDate={TODAY} defaultDate={TODAY} value={date} onChange={(d) => d && setDate(d)} popoverProps={inDialog} />
          </div>
          <div className={cn(ROW, "border-b bg-muted/50 py-1.5 text-xs font-medium text-muted-foreground max-lg:hidden")}>
            {["Item", "Quantity", "Batch", "Expiry", "Unit cost"].map((h) => (
              <span key={h}>{h}</span>
            ))}
            <span className="text-right">Total</span>
          </div>
          <ul className="min-h-0 flex-1 divide-y md:overflow-y-auto">
            {lines.map((l) => {
              const i = itemOf(l)
              return (
                <li key={l.id} className={cn(ROW, "py-2.5")}>
                  <div className="min-w-0 leading-tight max-lg:col-span-2">
                    <p className="text-[13px] font-semibold">{i?.name}</p>
                    <p className="text-xs text-muted-foreground">{i && [i.drug?.strength, isSeveral(branch) && branchName(i.branchId)].filter(Boolean).join(" · ")}</p>
                  </div>
                  <NumberInput size="xs" aria-label="Quantity" {...whole} hideControls placeholder="0" rightSection={<span className="truncate pr-2 text-xs text-muted-foreground">{i?.unit}</span>} rightSectionWidth={52} rightSectionPointerEvents="none" value={l.qty} onChange={(v) => setLine(l.id, { qty: v })} />
                  <TextInput size="xs" aria-label="Batch number" placeholder={isDrug(i?.category) ? "Batch no." : "Optional"} value={l.batch} onChange={(e) => setLine(l.id, { batch: e.currentTarget.value })} />
                  <ExpiryInput size="xs" aria-label="Expiry" value={l.expiry} onChange={(expiry) => setLine(l.id, { expiry })} />
                  <NumberInput size="xs" aria-label="Unit cost" {...money} value={l.cost} onChange={(v) => setLine(l.id, { cost: v })} />
                  <span className="text-[13px] font-semibold tabular-nums lg:text-right">{formatINR(amount(l))}</span>
                  <Button variant="ghost" size="icon-sm" className="max-lg:justify-self-end" aria-label={`Remove ${i?.name}`} onClick={() => setLines(lines.filter((x) => x.id !== l.id))}>
                    <Trash2 />
                  </Button>
                </li>
              )
            })}
            {!lines.length && (
              <li className="flex h-full flex-col items-center justify-center gap-2 px-6 py-12 text-center text-[13px] text-muted-foreground">
                <PackagePlus className="size-9 text-primary/40" aria-hidden />
                Choose the items you received from the list.
              </li>
            )}
          </ul>
          <div className="flex items-baseline justify-end gap-4 border-t bg-muted/50 px-4 py-2.5 text-[13px]">
            <span className="text-muted-foreground">
              {lines.length} {lines.length === 1 ? "item" : "items"}
            </span>
            <span>
              Grand total <b className="ml-1 text-base font-semibold tabular-nums">{formatINR(total)}</b>
            </span>
          </div>
        </section>
      </FormDialog>
      {creating && (
        <ItemDialog
          name={typed}
          branchId={at}
          onClose={() => setCreating(false)}
          onSaved={(i) => {
            add(i)
            setSearch("")
            setCreating(false)
          }}
        />
      )}
    </>
  )
}

export function StockOutDialog({ item: initial, type: startType = "Sold", onClose }: { item?: InventoryItem; type?: StockMove["type"]; onClose: () => void }) {
  const { inventory } = useClinicSetup()
  const { branch } = useBranch()
  const items = inBranch(inventory, branch).filter((i) => i.stock > 0)
  const [key, setKey] = useState(initial?.stock ? stockKey(initial) : null)
  const [type, setType] = useState<StockMove["type"]>(startType)
  const [batchNo, setBatchNo] = useState("")
  const [qty, setQty] = useState<number | string>("")
  const [note, setNote] = useState("")

  const item = items.find((i) => stockKey(i) === key)
  const forPatients = type === "Sold" || type === "Used in clinic"
  // Expired medicine must never reach a patient.
  const allowed = item?.batches.filter((b) => (forPatients ? !isExpired(b, TODAY) : type !== "Expired" || isExpired(b, TODAY))) ?? []
  const idOf = (b: (typeof allowed)[number]) => `${b.no}|${b.expiry}`
  const from = allowed.some((b) => idOf(b) === batchNo) ? allowed.filter((b) => idOf(b) === batchNo) : allowed
  const max = from.reduce((s, b) => s + b.qty, 0)
  const problem = !item ? "Choose the item" : !max ? (type === "Expired" ? "No expired stock of this item" : "Only expired stock is left") : !Number(qty) ? "Enter the quantity" : Number(qty) > max ? `Only ${max} ${item.unit} available` : ""

  const save = () => {
    if (!key || !item) return
    stockOut(key, from, Number(qty), type, note.trim())
    const left = availableStock(takeStock(item, from, Number(qty)).item, TODAY)
    toast.success(`${qty} ${item.unit} consumed`, { description: `${item.name}: ${left} left${left <= item.reorderLevel ? ". Time to order more." : ""}` })
    onClose()
  }

  return (
    <FormDialog className="sm:max-w-lg" icon={PackageMinus} title="Consume stock" description="Sold, used, expired or returned" problem={problem} submit="Consume stock" onSubmit={save} onClose={onClose}>
      <Select label="Item" required searchable placeholder="Choose an item" nothingFoundMessage="Nothing in stock with this name" data={itemOptions(items, isSeveral(branch))} value={key} onChange={(v) => { setKey(v); setBatchNo("") }} comboboxProps={inDialog} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label="Reason" allowDeselect={false} data={OUT_TYPES} value={type} onChange={(v) => v && setType(v as StockMove["type"])} comboboxProps={inDialog} />
        <NumberInput label="Quantity" required {...whole} description={item && max ? `${max} ${item.unit} available` : undefined} inputWrapperOrder={["label", "input", "description"]} value={qty} onChange={setQty} />
      </div>
      <Select label="Batch" allowDeselect={false} data={[{ value: "", label: "Earliest expiry first" }, ...allowed.map((b) => ({ value: idOf(b), label: [b.no || "No batch number", `${b.qty} left`, b.expiry && `expires ${formatDate(b.expiry)}`].filter(Boolean).join(" · ") }))]} value={from === allowed ? "" : batchNo} onChange={(v) => setBatchNo(v ?? "")} comboboxProps={inDialog} />
      <TextInput label="Note" placeholder="Patient name, bill number…" value={note} onChange={(e) => setNote(e.currentTarget.value)} />
    </FormDialog>
  )
}
