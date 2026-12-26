"use client"

import { useState } from "react"
import { Autocomplete, defaultOptionsFilter, NumberInput, Select, Textarea } from "@mantine/core"
import { Plus, Sparkles, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { FormDialog, inDialog } from "@/components/form-dialog"
import { newId, saveProcedure, useClinicSetup } from "@/components/use-clinic-setup"
import { Button } from "@/components/ui/button"
import { TotalCost } from "@/components/modules/admin/total-cost"
import { categoriesOf } from "@/lib/categories"
import { TAX_RATES } from "@/lib/tax"
import type { Branch, Procedure, ProcedureCategory, RoomType } from "@/lib/types"

const ROOM_TYPES: RoomType[] = ["Consultation", "Procedure", "Laser", "OT", "Hair Transplant"]

/** Common treatments; choosing one fills in the kind, room and time. */
const COMMON: Record<string, [ProcedureCategory, RoomType, number]> = {
  "Acne Extraction": ["Skin", "Procedure", 30],
  "Beard Transplant": ["Hair", "Hair Transplant", 240],
  "Cryotherapy": ["Skin", "Procedure", 20],
  "Dermaplaning": ["Skin", "Procedure", 40],
  "Ear Lobe Repair": ["Aesthetic", "OT", 45],
  "Fractional CO2 Laser": ["Laser", "Laser", 45],
  "HIFU Skin Tightening": ["Aesthetic", "Procedure", 60],
  "Laser Tattoo Removal": ["Laser", "Laser", 30],
  "Mole Removal": ["Skin", "OT", 30],
  "Oxygen Facial": ["Aesthetic", "Procedure", 45],
  "Skin Biopsy": ["Skin", "OT", 30],
  "Under-eye Filler": ["Aesthetic", "Procedure", 45],
  "Wart Removal": ["Skin", "Procedure", 20],
}

/** With `branch`, a new treatment can be kept to that branch only. */
export function ProcedureDialog({ procedure, branch, onClose }: { procedure?: Procedure; branch?: Branch; onClose: () => void }) {
  const { branchList, updateBranch } = useBranch()
  const [everywhere, setEverywhere] = useState(false)
  const { procedures, inventory } = useClinicSetup()
  const [name, setName] = useState(procedure?.name ?? "")
  const [category, setCategory] = useState<ProcedureCategory>(procedure?.category ?? "Skin")
  const [roomType, setRoomType] = useState<RoomType>(procedure?.roomType ?? "Procedure")
  const [price, setPrice] = useState<number | string>(procedure?.price ?? "")
  const [duration, setDuration] = useState<number | string>(procedure?.duration ?? 30)
  const [gst, setGst] = useState(String(procedure?.gst ?? 18))
  const [notes, setNotes] = useState(procedure?.notes ?? "")
  const [uses, setUses] = useState(procedure?.consumables ?? [])

  // One entry per item, whichever branch stocks it.
  const items = [...new Map(inventory.map((i) => [i.id, { value: i.id, label: i.name }])).values()]
  const clean = name.trim()
  const categories = categoriesOf(procedures)
  // "hair " is still Hair, not a new category.
  const typed = category.trim().replace(/\s+/g, " ")
  const kind = categories.find((c) => c.toLowerCase() === typed.toLowerCase()) ?? typed
  const taken = procedures.some((p) => p.id !== procedure?.id && p.name.toLowerCase() === clean.toLowerCase())
  const problem = !clean ? "Enter the treatment name" : taken ? "A treatment with this name already exists" : !kind ? "Choose or type a category" : !Number(price) ? "Enter the price" : Number(duration) < 5 ? "Enter the duration" : ""

  const save = () => {
    const id = procedure?.id ?? newId("PR")
    saveProcedure({ active: true, ...procedure, gst: Number(gst), notes: notes.trim() || undefined, id, name: clean, category: kind, roomType, price: Number(price), duration: Number(duration), consumables: uses })
    if (branch && !everywhere) branchList.filter((b) => b.id !== branch.id).forEach((b) => updateBranch(b.id, { notOffered: [...(b.notOffered ?? []), id] }))
    toast.success(procedure ? `${clean} updated` : `${clean} added`, { description: procedure ? undefined : branch ? `You can now book it at ${everywhere ? "every branch" : branch.name}.` : "You can now book it and bill it." })
    onClose()
  }

  return (
    <FormDialog icon={Sparkles} title={procedure ? "Edit treatment" : "Add treatment"} description="Used when booking, billing and selling packages" problem={problem} submit={procedure ? "Save changes" : "Add treatment"} onSubmit={save} onClose={onClose}>
      <Autocomplete
        label="Treatment name"
        required
        placeholder="Choose from the list, or type your own"
        data={procedure ? [] : Object.keys(COMMON).filter((n) => !procedures.some((p) => p.name === n))}
        value={name}
        onChange={setName}
        onOptionSubmit={(v) => {
          const [kind, room, minutes] = COMMON[v]
          setCategory(kind)
          setRoomType(room)
          setDuration(minutes)
        }}
        comboboxProps={inDialog}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Autocomplete
          label="Category"
          required
          placeholder="Choose, or type a new one"
          maxLength={24}
          data={categories}
          // Shows the whole list until something new is typed.
          filter={(o) => (categories.includes(o.search) ? o.options : (defaultOptionsFilter(o) as typeof o.options))}
          value={category}
          onChange={setCategory}
          rightSection={kind && !categories.includes(kind) ? <span className="rounded-full bg-primary/10 px-1.5 text-[11px] font-medium text-primary">New</span> : undefined}
          rightSectionWidth={48}
          comboboxProps={inDialog}
        />
        <Select label="Room needed" allowDeselect={false} data={ROOM_TYPES} value={roomType} onChange={(v) => v && setRoomType(v as RoomType)} comboboxProps={inDialog} />
        <NumberInput label="Price before tax" required prefix="₹" thousandSeparator="," thousandsGroupStyle="lakh" min={0} allowDecimal={false} allowNegative={false} hideControls placeholder="₹0" value={price} onChange={setPrice} />
        <Select label="Tax" allowDeselect={false} data={TAX_RATES.some((t) => t.value === gst) ? TAX_RATES : [...TAX_RATES, { value: gst, label: `GST ${gst}%` }]} value={gst} onChange={(v) => v && setGst(v)} comboboxProps={inDialog} />
        <NumberInput label="Duration" required suffix=" min" min={5} max={600} step={5} allowDecimal={false} allowNegative={false} value={duration} onChange={setDuration} />
        <div className="flex flex-col justify-end">
          <TotalCost price={Number(price) || 0} gst={Number(gst)} />
        </div>
      </div>
      {branch && <Select label="Done at" allowDeselect={false} data={[{ value: "here", label: `Only ${branch.name}` }, { value: "all", label: "Every branch" }]} value={everywhere ? "all" : "here"} onChange={(v) => setEverywhere(v === "all")} comboboxProps={inDialog} />}
      <Textarea label="Notes" placeholder="e.g. Price is for one session. Numbing cream is included." autosize minRows={2} maxRows={5} maxLength={500} value={notes} onChange={(e) => setNotes(e.currentTarget.value)} />
      <section className="space-y-2">
        <p className="text-sm font-medium">
          Items used <span className="text-xs font-normal text-muted-foreground">from inventory, for one session</span>
        </p>
        {uses.map((u, i) => (
          <div key={u.itemId} className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-[13px]">{items.find((x) => x.value === u.itemId)?.label}</span>
            <NumberInput size="xs" className="w-20" aria-label="Quantity" min={1} max={999} allowDecimal={false} value={u.qty} onChange={(v) => setUses(uses.map((x, n) => (n === i ? { ...x, qty: Math.max(1, Number(v) || 1) } : x)))} />
            <Button variant="ghost" size="icon-sm" aria-label="Remove item" onClick={() => setUses(uses.filter((_, n) => n !== i))}>
              <Trash2 />
            </Button>
          </div>
        ))}
        <Select size="sm" aria-label="Add an item" leftSection={<Plus className="size-4" />} placeholder="Add an item…" searchable value={null} nothingFoundMessage="Nothing found" data={items.filter((x) => !uses.some((u) => u.itemId === x.value))} onChange={(v) => v && setUses([...uses, { itemId: v, qty: 1 }])} comboboxProps={inDialog} />
      </section>
    </FormDialog>
  )
}
