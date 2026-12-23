"use client"

import { useState } from "react"
import { Lightbulb, Plus, X } from "lucide-react"
import { toast } from "sonner"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import { updatePatient } from "@/components/use-patients"
import { formatDate } from "@/lib/format"
import { allergyList, allergyText, COMMON_ALLERGIES, MEDICAL_HISTORY, NO_HISTORY } from "@/lib/medical"
import type { Patient, PatientPackage, VisitRecord } from "@/lib/types"
import { cn } from "@/lib/utils"

function EditableList({ title, items, suggestions, empty, danger, onChange }: { title: string; items: string[]; suggestions: string[]; empty: string; danger?: boolean; onChange: (items: string[]) => void }) {
  const [text, setText] = useState("")
  const [all, setAll] = useState(false)
  const left = suggestions.filter((s) => !items.some((i) => i.toLowerCase().startsWith(s.toLowerCase())))
  const add = (value: string) => {
    const v = value.trim().replace(/,/g, " ")
    if (v && !items.some((i) => i.toLowerCase() === v.toLowerCase())) onChange([...items, v])
    setText("")
  }
  return (
    <section className="space-y-2 px-3 py-3">
      <h3 className="text-[13px] font-semibold">{title}</h3>
      {items.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {items.map((i) => (
            <li key={i} className={cn("inline-flex h-6 items-center gap-1 rounded-md pr-1 pl-2 text-xs font-medium", danger ? "bg-destructive/10 text-destructive" : "bg-primary/10 text-primary")}>
              {i}
              <button
                type="button"
                aria-label={`Remove ${i}`}
                className="rounded p-0.5 outline-none hover:bg-black/10 focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => {
                  onChange(items.filter((x) => x !== i))
                  toast(`${i} removed`, { action: { label: "Undo", onClick: () => onChange(items) } })
                }}
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs text-muted-foreground">{empty}</p>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          add(text)
        }}
      >
        <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type and press Enter" aria-label={`Add to ${title.toLowerCase()}`} className="h-8 bg-card text-[13px]!" />
      </form>
      {left.length > 0 && (
        <div className="flex flex-wrap items-center gap-1">
          <Lightbulb className="size-3.5 text-muted-foreground" aria-label="Suggestions" />
          {(all ? left : left.slice(0, 5)).map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="inline-flex h-6 items-center gap-1 rounded-md border border-dashed px-1.5 text-xs! text-muted-foreground transition-colors outline-none hover:border-primary hover:text-primary focus-visible:ring-2 focus-visible:ring-ring">
              <Plus className="size-3" /> {s}
            </button>
          ))}
          {left.length > 5 && (
            <button type="button" onClick={() => setAll(!all)} className="px-1 text-xs! text-primary hover:underline">
              {all ? "Show less" : `${left.length - 5} more`}
            </button>
          )}
        </div>
      )}
    </section>
  )
}

/** Allergies, history and other things to know at a glance; edits save straight away. */
export function MedicalPanel({ patient, packages, records }: { patient: Patient; packages: PatientPackage[]; records: VisitRecord[] }) {
  const vitals = records.filter((r) => r.kind === "vitals").at(-1)
  const active = packages.filter((p) => p.usedSessions < p.totalSessions)
  const heading = "text-[13px] font-semibold"

  return (
    <aside aria-label="Medical profile" className="h-fit divide-y overflow-hidden rounded-2xl border bg-card shadow-xs">
      <h2 className="bg-muted/60 px-3 py-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Medical profile</h2>
      <EditableList title="Allergies" danger items={allergyList(patient.allergies)} suggestions={COMMON_ALLERGIES} empty="None known" onChange={(v) => updatePatient(patient.id, { allergies: allergyText(v) })} />
      <EditableList
        title="Medical history"
        items={patient.medicalHistory ?? []}
        suggestions={patient.medicalHistory?.length ? MEDICAL_HISTORY : [NO_HISTORY, ...MEDICAL_HISTORY]}
        empty="Nothing recorded yet"
        // "No known conditions" and an actual condition cannot both be true.
        onChange={(v) => updatePatient(patient.id, { medicalHistory: v.length > 1 && v.at(-1) !== NO_HISTORY ? v.filter((x) => x !== NO_HISTORY) : v })}
      />
      {vitals?.kind === "vitals" && (
        <section className="space-y-1.5 px-3 py-3">
          <h3 className={heading}>
            Latest vitals <span className="text-xs font-normal text-muted-foreground">{formatDate(vitals.date)}</span>
          </h3>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            {vitals.vitals.map((v) => (
              <div key={v.label}>
                <dt className="text-muted-foreground">{v.label}</dt>
                <dd className="font-medium">{v.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {active.length > 0 && (
        <section className="space-y-2 px-3 py-3">
          <h3 className={heading}>Active packages</h3>
          {active.map((p) => (
            <div key={p.id} className="space-y-1 text-xs">
              <p className="flex justify-between gap-2">
                <span className="truncate" title={p.name}>{p.name}</span>
                <b className="shrink-0 font-semibold">{p.totalSessions - p.usedSessions} left</b>
              </p>
              <Progress value={(p.usedSessions / p.totalSessions) * 100} aria-label={`${p.usedSessions} of ${p.totalSessions} sessions used`} />
            </div>
          ))}
        </section>
      )}
      {!!patient.family?.length && (
        <section className="space-y-1 px-3 py-3 text-xs">
          <h3 className={heading}>Family</h3>
          {patient.family.map((m, i) => (
            <p key={i} className="flex justify-between gap-2">
              <span>
                {m.name} <span className="text-muted-foreground">({m.relation})</span>
              </span>
              {m.phone && <span className="tabular-nums">{m.phone}</span>}
            </p>
          ))}
        </section>
      )}
    </aside>
  )
}
