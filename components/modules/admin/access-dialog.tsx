"use client"

import { useState } from "react"
import { BellRing, KeyRound, ShieldCheck } from "lucide-react"
import { toast } from "sonner"
import { FormDialog } from "@/components/form-dialog"
import { accessOf, saveAccess, useClinicSettings } from "@/components/use-clinic-settings"
import { Segments, SwitchRow } from "@/components/workbench"
import { ACCESS_AREAS, ACCESS_PRESETS, ALERT_CHANNELS, presetOf, STAFF_ALERTS, type AccessLevel, type AlertScope } from "@/lib/access"
import { ROLE_LABELS } from "@/lib/format"
import type { Staff } from "@/lib/types"
import { cn } from "@/lib/utils"

const LEVELS: { value: AccessLevel; label: string }[] = [
  { value: "none", label: "No" },
  { value: "view", label: "View" },
  { value: "edit", label: "Edit" },
]
const SCOPES: { value: AlertScope; label: string }[] = [
  { value: "off", label: "Off" },
  { value: "own", label: "Own" },
  { value: "all", label: "Everyone's" },
]

export function AccessDialog({ person, onClose }: { person: Staff; onClose: () => void }) {
  const [form, setForm] = useState(accessOf(person, useClinicSettings().access))
  const [tab, setTab] = useState<"access" | "alerts">("access")
  const set = (patch: Partial<typeof form>) => setForm({ ...form, ...patch })
  const preset = presetOf(form.levels)
  const noChannel = !form.channels.length && Object.values(form.alerts).some((s) => s !== "off")

  return (
    <FormDialog
      className="sm:max-w-4xl"
      bodyClassName="p-4"
      icon={ShieldCheck}
      title={person.name}
      description={`${ROLE_LABELS[person.role]} · what they can open, and what they are told about`}
      problem={noChannel ? "Choose how the alerts are sent" : ""}
      submit="Save permissions"
      onClose={onClose}
      onSubmit={() => {
        saveAccess(person.id, form)
        toast.success("Permissions saved", { description: `${person.name} · ${form.login ? preset : "Cannot sign in"}` })
        onClose()
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segments
          label="Section"
          options={[
            { value: "access", label: <span className="flex items-center gap-1.5"><KeyRound className="size-3.5" /> Permissions</span> },
            { value: "alerts", label: <span className="flex items-center gap-1.5"><BellRing className="size-3.5" /> Alerts</span> },
          ]}
          value={tab}
          onChange={setTab}
        />
        <div className="w-44 rounded-lg border px-3 py-1.5">
          <SwitchRow label="Can sign in" checked={form.login} onChange={(login) => set({ login })} />
        </div>
      </div>

      {tab === "access" ? (
        <div className={cn("grid gap-4 md:grid-cols-[13rem_1fr]", !form.login && "pointer-events-none opacity-50")} inert={!form.login}>
          <div role="group" aria-label="Start from" className="grid content-start gap-1.5 max-md:grid-cols-2">
            {Object.entries(ACCESS_PRESETS).map(([name, p]) => (
              <button key={name} type="button" aria-pressed={preset === name} onClick={() => set({ levels: p.levels })} className={cn("rounded-xl border px-3 py-2 text-left text-[13px]! outline-none hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50", preset === name && "border-primary bg-primary/10")}>
                <span className="block font-semibold">{name}</span>
                <span className="block text-xs text-muted-foreground">{p.hint}</span>
              </button>
            ))}
            {preset === "Custom" && <p className="rounded-xl border border-dashed border-primary bg-primary/5 px-3 py-2 text-[13px] font-semibold text-primary">Custom</p>}
          </div>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              {ACCESS_AREAS.map(({ group, areas }) => (
                <section key={group} className="overflow-hidden rounded-xl border">
                  <h3 className="bg-muted/60 px-3 py-1.5 text-xs font-semibold text-muted-foreground">{group}</h3>
                  <ul className="divide-y">
                    {Object.entries(areas).map(([id, label]) => (
                      <li key={id} className="flex items-center justify-between gap-2 py-1.5 pr-1.5 pl-3 text-[13px]">
                        <span className="min-w-0">{label}</span>
                        <Segments label={label} options={LEVELS} value={form.levels[id]} onChange={(level) => set({ levels: { ...form.levels, [id]: level } })} />
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            <div className="rounded-xl border px-3 py-2">
              <SwitchRow label="Only their own patients" hint="Hides patients and appointments booked with others" checked={form.ownOnly} onChange={(ownOnly) => set({ ownOnly })} />
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <ul className="divide-y rounded-xl border">
            {(Object.keys(STAFF_ALERTS) as (keyof typeof STAFF_ALERTS)[]).map((id) => (
              <li key={id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-[13px]">
                <span>
                  <span className="block font-medium">{STAFF_ALERTS[id].label}</span>
                  <span className="block text-xs text-muted-foreground">{STAFF_ALERTS[id].hint}</span>
                </span>
                <Segments label={STAFF_ALERTS[id].label} options={SCOPES} value={form.alerts[id]} onChange={(scope) => set({ alerts: { ...form.alerts, [id]: scope } })} />
              </li>
            ))}
          </ul>
          <div role="group" aria-label="Send alerts by" className="flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2.5 text-[13px]">
            <span className="mr-auto font-medium">Send alerts by</span>
            {ALERT_CHANNELS.map((c) => {
              const on = form.channels.includes(c)
              return (
                <button key={c} type="button" aria-pressed={on} onClick={() => set({ channels: on ? form.channels.filter((x) => x !== c) : [...form.channels, c] })} className={cn("h-8 rounded-lg border px-3 text-[13px]! outline-none hover:border-primary/50 focus-visible:ring-3 focus-visible:ring-ring/50", on && "border-primary bg-primary/10 font-medium! text-primary")}>
                  {c}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </FormDialog>
  )
}
