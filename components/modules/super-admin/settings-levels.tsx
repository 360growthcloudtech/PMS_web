"use client"

import { NumberInput, Select, TextInput } from "@mantine/core"
import { Crown, Medal, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Rule } from "@/components/modules/super-admin/setting-rule"
import { Button } from "@/components/ui/button"
import { newId } from "@/components/use-clinic-setup"
import { useSaving } from "@/components/use-saving"
import { Pane, SaveBar } from "@/components/workbench"
import { api } from "@/lib/api/client"
import type { PatientLevel } from "@/lib/api/clinic"
import { change, patientLevels } from "@/lib/clinic-data"
import { formatINR } from "@/lib/format"

const MOST = 10
/** `key` stays the same while a level is edited; a new one has no id yet. */
export type LevelDraft = { key: string; id: string | null; name: string; minSpent: number | string; isVipFrom: boolean; perk: string }

const draftOf = ({ id, name, minSpent, isVipFrom, perk }: PatientLevel): LevelDraft => ({ key: id!, id: id!, name, minSpent, isVipFrom, perk: perk ?? "" })
const blank = (name = ""): LevelDraft => ({ key: newId("L"), id: null, name, minSpent: "", isVipFrom: false, perk: "" })

function problemOf(levels: LevelDraft[]) {
  const unnamed = levels.some((l) => !l.name.trim())
  if (unnamed) return "Every level needs a name"
  const open = levels.find((l) => l.minSpent === "")
  if (open) return `Enter the amount for ${open.name.trim()}`
  if (new Set(levels.map((l) => l.name.trim().toLowerCase())).size < levels.length) return "Two levels have the same name"
  if (new Set(levels.map((l) => Number(l.minSpent))).size < levels.length) return "Two levels start at the same amount"
  return ""
}

/** Levels that patients reach by what they spend, and the one where VIP starts. */
export function LevelSettings({ saved, draft, setDraft }: { saved: PatientLevel[]; draft: LevelDraft[] | null; setDraft: (d: LevelDraft[] | null) => void }) {
  const { busy, run } = useSaving()
  const levels = draft ?? saved.map(draftOf)
  const set = (key: string, patch: Partial<LevelDraft>) => setDraft(levels.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  const problem = problemOf(levels)
  const vipFrom = levels.find((l) => l.isVipFrom)
  const vips = vipFrom ? levels.filter((l) => l === vipFrom || Number(l.minSpent) > Number(vipFrom.minSpent)).map((l) => l.name.trim() || "New level") : []

  const save = () =>
    run(async () => {
      await change(api.settings.saveLevels({ patientLevelsRequest: { levels: levels.map(({ id, name, minSpent, isVipFrom, perk }) => ({ id, name, minSpent: Number(minSpent), isVipFrom, perk: perk.trim() || null })) } }), patientLevels)
      setDraft(null)
      toast.success("Patient levels saved")
    })

  return (
    <Pane icon={Medal} title="Patient levels" note="By the money a patient has spent in all branches" footer={<SaveBar dirty={!!draft} busy={busy} problem={problem} idle={levels.length ? "Saved. The lowest level is first." : "No levels yet"} onDiscard={() => setDraft(null)} onSave={save} />}>
      {!levels.length ? (
        <div className="mx-auto max-w-md space-y-3 py-10 text-center">
          <p className="text-sm text-muted-foreground">Give your patients levels, such as Silver, Gold and Platinum. You choose the names and how much a patient spends to reach each one.</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button size="sm" onClick={() => setDraft(["Silver", "Gold", "Platinum"].map(blank))}>
              Start with Silver, Gold, Platinum
            </Button>
            <Button size="sm" variant="outline" onClick={() => setDraft([blank()])}>
              Start with one level
            </Button>
          </div>
        </div>
      ) : (
        <div className="max-w-4xl">
          <ul className="space-y-2">
            {levels.map((level, i) => {
              const name = level.name.trim() || `level ${i + 1}`
              return (
                <li key={level.key} className="grid grid-cols-2 items-end gap-2 rounded-xl border p-2.5 sm:grid-cols-[1fr_11rem_1.6fr_auto]">
                  <TextInput size="sm" label="Level" aria-label={`Name of level ${i + 1}`} placeholder="Gold" maxLength={24} value={level.name} onChange={(e) => set(level.key, { name: e.currentTarget.value })} />
                  <NumberInput size="sm" label="Spent at least" aria-label={`Amount for ${name}`} prefix="₹" thousandSeparator="," thousandsGroupStyle="lakh" placeholder="₹50,000" min={0} max={100_000_000} clampBehavior="strict" allowDecimal={false} allowNegative={false} hideControls value={level.minSpent} onChange={(v) => set(level.key, { minSpent: v })} />
                  <TextInput className="max-sm:col-span-2" size="sm" label="Benefit (optional)" aria-label={`Benefit of ${name}`} placeholder="Free consultation every 3 months" maxLength={90} value={level.perk} onChange={(e) => set(level.key, { perk: e.currentTarget.value })} />
                  <Button variant="ghost" size="icon-sm" aria-label={`Delete ${name}`} title="Delete" onClick={() => setDraft(levels.filter((l) => l !== level))}>
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              )
            })}
          </ul>
          {levels.length < MOST && (
            <Button variant="outline" size="sm" className="mt-2" onClick={() => setDraft([...levels, blank()])}>
              <Plus className="size-4" /> Add level
            </Button>
          )}
          <div className="mt-4 border-t pt-3">
            <Rule title="VIP patients" text={!vipFrom ? "No level is VIP." : vipFrom.minSpent === "" ? `VIP starts at ${vips[0]}.` : `${new Intl.ListFormat("en-IN").format(vips)} patients are VIP: everyone who has spent ${formatINR(Number(vipFrom.minSpent))} or more.`}>
              <Select size="sm" className="w-48" aria-label="VIP starts at" leftSection={<Crown className="size-4" aria-hidden />} allowDeselect={false} data={[{ value: "", label: "No VIP" }, ...levels.map((l, i) => ({ value: l.key, label: l.name.trim() ? `From ${l.name.trim()}` : `From level ${i + 1}` }))]} value={vipFrom?.key ?? ""} onChange={(v) => setDraft(levels.map((l) => ({ ...l, isVipFrom: l.key === v })))} />
            </Rule>
          </div>
        </div>
      )}
    </Pane>
  )
}
