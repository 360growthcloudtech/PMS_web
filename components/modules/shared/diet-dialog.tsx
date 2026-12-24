"use client"

import { useState } from "react"
import { Autocomplete, Select, TagsInput, TextInput } from "@mantine/core"
import { CircleAlert, ListPlus, Plus, Salad, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { saveDietChart } from "@/components/use-clinic-records"
import { doctorOptions, staffName, TODAY } from "@/lib/data"
import { DIET_GOALS, DIET_TITLES, STANDARD_MEALS } from "@/lib/diet"
import { allergyList } from "@/lib/medical"
import type { DietChart, Patient } from "@/lib/types"

interface Meal {
  time: string
  name: string
  items: string[]
}

const toMeals = (meals: DietChart["meals"]): Meal[] =>
  meals.map((m) => {
    const [time, name = ""] = m.time.split(" · ")
    return { time, name, items: m.items.split(", ") }
  })
const EMPTY_DAY = toMeals(STANDARD_MEALS).map((m) => ({ ...m, items: [] }))
/** Pasted text can carry its own commas. */
const splitFoods = (items: string[]) => [...new Set(items.flatMap((x) => x.split(",")).map((x) => x.trim()))].filter(Boolean)
const inDialog = { withinPortal: false, shadow: "md" as const }

interface DietDialogProps {
  patient: Patient
  doctorId: string
  /** Set when staff fill the chart in for a doctor. */
  chooseDoctor: boolean
  /** Earlier chart to start from. */
  from?: DietChart
  onOpenChange: (open: boolean) => void
}

/** Rendered only while open, so every chart starts fresh. */
export function DietDialog({ patient, doctorId: initialDoctor, chooseDoctor, from, onOpenChange }: DietDialogProps) {
  const doctors = doctorOptions(patient.branchId)
  const [doctorId, setDoctorId] = useState(chooseDoctor && !doctors.some((d) => d.value === initialDoctor) ? (doctors[0]?.value ?? "") : initialDoctor)
  const [title, setTitle] = useState(from?.title ?? "")
  const [goal, setGoal] = useState(from?.goal ?? "")
  const [meals, setMeals] = useState(() => (from ? toMeals(from.meals) : EMPTY_DAY))
  const allergies = allergyList(patient.allergies)

  const filled = meals.filter((m) => m.items.length)
  const problem = !title.trim()
    ? "Enter a name for the plan"
    : !goal.trim()
      ? "Enter the goal"
      : !filled.length
        ? "Add food to at least one meal"
        : filled.some((m) => !m.time || !m.name.trim())
          ? "Every meal with food needs a time and a name"
          : new Set(filled.map((m) => m.time)).size < filled.length
            ? "Two meals have the same time"
            : ""

  const setMeal = (i: number, patch: Partial<Meal>) => setMeals(meals.map((m, x) => (x === i ? { ...m, ...patch } : m)))

  const save = () => {
    const undo = saveDietChart({
      id: crypto.randomUUID(),
      patientId: patient.id,
      doctorId,
      date: TODAY,
      title: title.trim(),
      goal: goal.trim(),
      meals: filled.toSorted((a, b) => a.time.localeCompare(b.time)).map((m) => ({ time: `${m.time} · ${m.name.trim()}`, items: m.items.join(", ") })),
    })
    toast.success("Diet chart saved", { action: { label: "Undo", onClick: undo } })
    onOpenChange(false)
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0 sm:max-w-3xl">
        <header className="flex shrink-0 items-center gap-3 rounded-t-xl border-b bg-muted/50 py-3 pr-12 pl-5">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Salad className="size-4.5" />
          </span>
          <div className="min-w-0 space-y-1">
            <DialogTitle className="font-semibold">New diet chart</DialogTitle>
            <DialogDescription className="text-xs">
              {patient.name}
              {!chooseDoctor && ` · by ${staffName(doctorId)}`}
            </DialogDescription>
          </div>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {allergies.length > 0 && (
            <p className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-[13px] text-destructive">
              <CircleAlert className="size-4 shrink-0" /> Allergic to {allergies.join(", ")}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Autocomplete size="sm" label="Plan name" required placeholder="Choose or type" data={DIET_TITLES} value={title} onChange={setTitle} openOnFocus={false} comboboxProps={inDialog} />
            <Autocomplete size="sm" label="Goal" required placeholder="Choose or type" data={DIET_GOALS} value={goal} onChange={setGoal} openOnFocus={false} comboboxProps={inDialog} />
            {chooseDoctor && <Select size="sm" label="Doctor" allowDeselect={false} data={doctors} value={doctorId} onChange={(v) => v && setDoctorId(v)} comboboxProps={inDialog} />}
          </div>

          <section className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium">
                Meals <span className="text-xs font-normal text-muted-foreground">Press Enter or comma after each food. Empty meals are left out.</span>
              </p>
              {!filled.length && (
                <Button variant="outline" size="sm" className="text-[13px]!" onClick={() => setMeals(toMeals(STANDARD_MEALS))}>
                  <ListPlus /> Fill standard meals
                </Button>
              )}
            </div>
            {meals.map((m, i) => (
              <div key={i} className="grid grid-cols-[8.5rem_1fr_auto] items-start gap-2 rounded-lg border bg-muted/30 p-2 sm:grid-cols-[8.5rem_9rem_1fr_auto]">
                <TextInput size="sm" type="time" aria-label={`Time of meal ${i + 1}`} value={m.time} onChange={(e) => setMeal(i, { time: e.currentTarget.value })} />
                <TextInput size="sm" aria-label={`Name of meal ${i + 1}`} placeholder="Meal name" value={m.name} onChange={(e) => setMeal(i, { name: e.currentTarget.value })} />
                <TagsInput
                  size="sm"
                  className="max-sm:order-last max-sm:col-span-3"
                  aria-label={`Food for ${m.name || `meal ${i + 1}`}`}
                  placeholder={m.items.length ? "" : "e.g. 2 rotis, dal, salad"}
                  value={m.items}
                  onChange={(items) => setMeal(i, { items: splitFoods(items) })}
                  styles={{ inputField: { minWidth: 48 } }}
                />
                <Button variant="ghost" size="icon" aria-label={`Remove ${m.name || `meal ${i + 1}`}`} disabled={meals.length === 1} onClick={() => setMeals(meals.filter((_, x) => x !== i))}>
                  <Trash2 />
                </Button>
              </div>
            ))}
            <Button variant="outline" size="sm" className="text-[13px]!" onClick={() => setMeals([...meals, { time: "", name: "", items: [] }])}>
              <Plus /> Add meal
            </Button>
          </section>
        </div>

        <footer className="flex shrink-0 flex-wrap items-center justify-end gap-2 rounded-b-xl border-t bg-card px-5 py-3">
          <p className="mr-auto text-xs text-muted-foreground" aria-live="polite">
            {problem}
          </p>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={!!problem} onClick={save}>
            Save diet chart
          </Button>
        </footer>
      </DialogContent>
    </Dialog>
  )
}
