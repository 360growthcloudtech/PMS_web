"use client"

import { useMemo, useState } from "react"
import { Eye, LayoutGrid, Pencil, Plus, Shapes, Sparkles, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { BranchBoard } from "@/components/branch-board"
import { FormDialog } from "@/components/form-dialog"
import { lookOf } from "@/components/modules/admin/category-dialogs"
import { TreatmentDialog } from "@/components/modules/admin/treatment-dialog"
import { Button } from "@/components/ui/button"
import { Unready } from "@/components/unready"
import { BigButton, OneScreen, StatStrip, type Stat } from "@/components/workbench"
import { api } from "@/lib/api/client"
import type { Branch, Category, Room, Treatment } from "@/lib/api/clinic"
import { useShared } from "@/lib/api/list"
import { branchList, categoryList, change, roomList, treatmentList } from "@/lib/clinic-data"
import { formatINR } from "@/lib/format"
import { photoUrl } from "@/lib/photo"
import { withTax } from "@/lib/tax"
import { discountOf, pageOf } from "@/lib/treatments"

/** Categories with a tile of their own; with more than this, the biggest keep theirs and the rest go under More. */
const MAX_TILES = 5
type Group = "all" | "more" | `in:${string}`
const NONE: never[] = []
const FOR = { All: "Everyone", Women: "Women", Men: "Men" }

/** Everything about a treatment, only to read. */
function ViewDialog({ treatment, category, room, branches, onEdit, onClose }: { treatment: Treatment; category?: Category; room?: Room; branches: Branch[]; onEdit: () => void; onClose: () => void }) {
  const { name, price, gst, minutes, notes, isBookable, branchIds } = treatment
  const page = pageOf(treatment)
  const numbered = (lines: string[]) => lines.map((line, i) => `${i + 1}. ${line}`).join("\n")
  const details = [
    ["Category", category?.name],
    ["Price", formatINR(price)],
    ["Tax", gst ? `${gst}%` : "No tax"],
    ["Total with tax", formatINR(withTax(price, gst))],
    ["Duration", `${minutes} min`],
    ["Room needed", room?.name],
    ["For", FOR[page.audience ?? "All"]],
    ["Branches", branches.filter((b) => branchIds.includes(b.id)).map((b) => b.name).join(", ") || "Not in any branch"],
    ["Booking", isBookable ? "Can be booked" : "Hidden from booking"],
    ["Notes for staff", notes],
  ]
  /** Shown only when filled in. */
  const forPatients = [
    ["Before discount", page.originalPrice && `${formatINR(page.originalPrice)} ${discountOf(price, page.originalPrice)}`],
    ["Description", page.description],
    ["Helps with", page.concern],
    ["Downtime", page.downtime],
    ["How it works", numbered(page.steps.map((s) => [s.title, s.description].filter(Boolean).join(": ")))],
    ["How often", page.frequency],
    ["Ideal for", page.idealFor],
    ["Not ideal for", page.notIdealFor],
    ["Before care", page.beforeCare.join("\n")],
    ["After care", page.afterCare.join("\n")],
    ["Questions", page.faqs.map((f) => `${f.question}\n${f.answer}`).join("\n\n")],
  ].filter(([, value]) => value)
  return (
    <FormDialog icon={Sparkles} title={name} description={category?.name ?? "Treatment"} submit="Edit" onSubmit={onEdit} onClose={onClose}>
      {page.photos.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {page.photos.map((photo, i) => (
            <li key={photo} className="size-20 overflow-hidden rounded-xl border bg-muted">
              {/* eslint-disable-next-line @next/next/no-img-element -- comes from the photo storage, already small */}
              <img src={photoUrl(photo)} alt={`Photo ${i + 1}`} className="size-full object-cover" />
            </li>
          ))}
        </ul>
      )}
      <dl className="divide-y rounded-xl border text-[13px]">
        {[...details, ...forPatients].map(([label, value]) => (
          <div key={label} className="flex gap-3 px-3 py-2">
            <dt className="w-28 shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0 flex-1 break-words whitespace-pre-line">{value || "Not added"}</dd>
          </div>
        ))}
      </dl>
    </FormDialog>
  )
}

function DeleteDialog({ treatment, onClose }: { treatment: Treatment; onClose: () => void }) {
  return (
    <FormDialog
      className="sm:max-w-md"
      icon={Trash2}
      title={`Delete ${treatment.name}?`}
      description="It leaves the list, every branch and the app"
      submit="Delete"
      onClose={onClose}
      onSubmit={async () => {
        await change(api.treatments.remove({ id: treatment.id }), treatmentList, roomList)
        toast.success(`${treatment.name} deleted`)
        onClose()
      }}
    >
      <p className="text-[13px] text-muted-foreground">This cannot be undone. Old visits and bills stay. To stop it only for some time, switch off &quot;Can be booked&quot; under Edit instead.</p>
    </FormDialog>
  )
}

type Open = { add: true } | { view: Treatment } | { edit: Treatment } | { remove: Treatment }

export function TreatmentsModule() {
  const categoriesNow = useShared(categoryList)
  const treatmentsNow = useShared(treatmentList)
  const roomsNow = useShared(roomList)
  const branchesNow = useShared(branchList)
  const master = categoriesNow.data ?? NONE
  const treatments = treatmentsNow.data ?? NONE
  const [group, setGroup] = useState<Group>("all")
  const [dialog, setDialog] = useState<Open | null>(null)
  const close = () => setDialog(null)

  // Biggest first, but in the usual order while they all fit.
  const categories = useMemo<Stat<Group>[]>(() => {
    const all = master.map((c) => ({ ...lookOf(c), id: `in:${c.id}` as Group, label: c.name, hint: `${c.name} treatments`, value: treatments.filter((t) => t.categoryId === c.id).length }))
    return all.length > MAX_TILES ? all.sort((a, b) => b.value - a.value) : all
  }, [master, treatments])

  const [rooms, branches] = [roomsNow.data, branchesNow.data]
  if (!categoriesNow.data || !treatmentsNow.data || !rooms || !branches)
    return (
      <Unready
        title="Treatments"
        problem={categoriesNow.problem ?? treatmentsNow.problem ?? roomsNow.problem ?? branchesNow.problem}
        retry={() => [categoryList, treatmentList, roomList, branchList].forEach((list) => void list.reload())}
      />
    )

  const crowded = categories.length > MAX_TILES
  const rest = crowded ? categories.slice(MAX_TILES - 1) : []
  // The category may have been deleted.
  const shown = group.startsWith("in:") && !categories.some((c) => c.id === group) ? "all" : group
  const inCategory = shown.startsWith("in:") ? shown.slice(3) : undefined
  const categoryOf = (t: Treatment) => master.find((c) => c.id === t.categoryId)
  const stats: Stat<Group>[] = [
    { id: "all", label: "Treatments", hint: "Everything you can book and bill", icon: LayoutGrid, tone: "blue", value: treatments.length },
    ...(crowded ? categories.slice(0, MAX_TILES - 1) : categories),
    ...(crowded ? [{ id: "more" as const, label: "More", hint: "All the other categories", icon: Shapes, tone: "teal" as const, value: `+${rest.length}`, more: rest }] : []),
  ]

  return (
    <OneScreen title="Treatments">
      <div className="flex shrink-0 flex-wrap items-center gap-3">
        <StatStrip label="Show" stats={stats} value={shown} onChange={setGroup} />
        <BigButton main icon={Plus} onClick={() => setDialog({ add: true })}>
          Add treatment
        </BigButton>
      </div>
      <BranchBoard
        title={inCategory ? `${master.find((c) => c.id === inCategory)?.name} treatments` : "All treatments"}
        words={["treatment", "treatments"]}
        branches={branches}
        items={treatments
          .filter((t) => !inCategory || t.categoryId === inCategory)
          .map((t) => {
            const category = categoryOf(t)
            const [photo] = pageOf(t).photos
            return { id: t.id, name: t.name, branchIds: t.branchIds, sub: `${category ? `${category.name} · ` : ""}${formatINR(t.price)}`, avatar: { ...lookOf(category), ...(photo && { photo: photoUrl(photo) }) }, note: t.isBookable ? undefined : "Hidden from booking" }
          })}
        onSet={(inBranchRequest) => change(api.treatments.setInBranch({ inBranchRequest }), treatmentList)}
        actions={({ id, name }) => {
          const treatment = treatments.find((t) => t.id === id)!
          return (
            <>
              <Button variant="ghost" size="icon-xs" title="View" aria-label={`View ${name}`} onClick={() => setDialog({ view: treatment })}>
                <Eye />
              </Button>
              <Button variant="ghost" size="icon-xs" title="Edit" aria-label={`Edit ${name}`} onClick={() => setDialog({ edit: treatment })}>
                <Pencil />
              </Button>
              <Button variant="ghost" size="icon-xs" className="hover:text-destructive" title="Delete" aria-label={`Delete ${name}`} onClick={() => setDialog({ remove: treatment })}>
                <Trash2 />
              </Button>
            </>
          )
        }}
      />
      {dialog && "view" in dialog && <ViewDialog treatment={dialog.view} category={categoryOf(dialog.view)} room={rooms.find((r) => r.id === dialog.view.roomId)} branches={branches} onEdit={() => setDialog({ edit: dialog.view })} onClose={close} />}
      {dialog && ("add" in dialog || "edit" in dialog) && <TreatmentDialog treatment={"edit" in dialog ? dialog.edit : undefined} inCategory={inCategory} categories={master} rooms={rooms} treatments={treatments} onClose={close} />}
      {dialog && "remove" in dialog && <DeleteDialog treatment={dialog.remove} onClose={close} />}
    </OneScreen>
  )
}
