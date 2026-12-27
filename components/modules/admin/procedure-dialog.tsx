"use client"

import { useState } from "react"
import { Autocomplete, NumberInput, Select, Textarea } from "@mantine/core"
import { Plus, Sparkles, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { FormDialog, inDialog } from "@/components/form-dialog"
import { newId, saveProcedure, useClinicSetup } from "@/components/use-clinic-setup"
import { Button } from "@/components/ui/button"
import { TotalCost } from "@/components/modules/admin/total-cost"
import { TAX_RATES } from "@/lib/tax"
import type { Branch, Procedure, RoomType } from "@/lib/types"

const ROOM_TYPES: RoomType[] = ["Consultation", "Procedure", "Laser", "OT", "Hair Transplant"]

/** Common treatments; choosing one fills in the category (by id), room and time. */
const COMMON: Record<string, [string, RoomType, number]> = {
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

/** With `branch`, a new treatment can be kept to that branch only. `inCategory` is the category a new one starts in. */
export function ProcedureDialog({ procedure, inCategory, branch, onClose }: { procedure?: Procedure; inCategory?: string; branch?: Branch; onClose: () => void }) {
  const { branchList, updateBranch } = useBranch()
  const [everywhere, setEverywhere] = useState(false)
  const { categories, procedures, inventory } = useClinicSetup()
  const [name, setName] = useState(procedure?.name ?? "")
  const [category, setCategory] = useState(procedure?.category ?? inCategory ?? null)
  const [roomType, setRoomType] = useState<RoomType>(procedure?.roomType ?? "Procedure")
  const [price, setPrice] = useState<number | string>(procedure?.price ?? "")
  const [duration, setDuration] = useState<number | string>(procedure?.duration ?? 30)
  const [gst, setGst] = useState(String(procedure?.gst ?? 18))
  const [notes, setNotes] = useState(procedure?.notes ?? "")
  const [uses, setUses] = useState(procedure?.consumables ?? [])

  // One entry per item, whichever branch stocks it.
  const items = [...new Map(inventory.map((i) => [i.id, { value: i.id, label: i.name }])).values()]
  const clean = name.trim()
  const taken = procedures.some((p) => p.id !== procedure?.id && p.name.toLowerCase() === clean.toLowerCase())
  const problem = !clean ? "Enter the treatment name" : taken ? "A treatment with this name already exists" : !category ? "Choose the category" : !Number(price) ? "Enter the price" : Number(duration) < 5 ? "Enter the duration" : ""

  const save = () => {
    if (!category) return
    const id = procedure?.id ?? newId("PR")
    saveProcedure({ active: true, ...procedure, gst: Number(gst), notes: notes.trim() || undefined, id, name: clean, category, roomType, price: Number(price), duration: Number(duration), consumables: uses })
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
          const [categoryId, room, minutes] = COMMON[v]
          const usual = categories.find((c) => c.id === categoryId)
          if (usual) setCategory(usual.name)
          setRoomType(room)
          setDuration(minutes)
        }}
        comboboxProps={inDialog}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Select label="Category" required searchable placeholder="Choose the category" nothingFoundMessage="Not found. Add it on the Categories page." allowDeselect={false} data={categories.map((c) => c.name)} value={category} onChange={setCategory} comboboxProps={inDialog} />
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
