"use client"

import { useState } from "react"
import Link from "next/link"
import { Building2, Camera, Check, FileSignature, Files, type LucideIcon, MessagesSquare, Receipt, Sparkles, Download, Users } from "lucide-react"
import { toast } from "sonner"
import { useBranch } from "@/components/branch-context"
import { FormDialog } from "@/components/form-dialog"
import { PatientAvatar } from "@/components/patient-avatar"
import { Checkbox } from "@/components/ui/checkbox"
import { Tip } from "@/components/ui/tooltip"
import { saveSettings, useClinicSettings } from "@/components/use-clinic-settings"
import { BigButton, OneScreen, Pane } from "@/components/workbench"
import { filterName, inFilter, isSeveral, TODAY } from "@/lib/data"
import { formatDate, formatNumber } from "@/lib/format"
import { branchStorage, CLEANUPS, KIND_IDS, largestPatients, sizeText, STORAGE_KINDS, usedBy, type BranchStorage, type StorageKind } from "@/lib/storage"
import { cn } from "@/lib/utils"

const ICONS: Record<StorageKind, LucideIcon> = { photos: Camera, files: Files, consents: FileSignature, bills: Receipt, chat: MessagesSquare }
/** Sample size of one clean-up in one branch. */
const freed = (raw: BranchStorage, c: (typeof CLEANUPS)[number]) => raw.used[c.kind] * c.share

function CleanUpDialog({ rows, cleaned, onClose }: { rows: BranchStorage[]; cleaned: string[]; onClose: () => void }) {
  const options = CLEANUPS.map((c) => {
    const todo = rows.filter((r) => !cleaned.includes(`${r.branchId}:${c.id}`))
    return { ...c, keys: todo.map((r) => `${r.branchId}:${c.id}`), gb: todo.reduce((n, r) => n + freed(r, c), 0) }
  }).filter((c) => c.gb > 0)
  const [chosen, setChosen] = useState(options.map((o) => o.id))
  const picked = options.filter((o) => chosen.includes(o.id))
  const gb = picked.reduce((n, o) => n + o.gb, 0)
  return (
    <FormDialog
      className="sm:max-w-lg"
      icon={Sparkles}
      title="Clean up storage"
      description="Patient records, photos in use and signed forms are never touched"
      problem={!options.length ? "Nothing to clean up" : !picked.length ? "Choose what to clear" : ""}
      submit={gb ? `Free ${sizeText(gb)}` : "Clean up"}
      onClose={onClose}
      onSubmit={() => {
        saveSettings({ cleaned: [...cleaned, ...picked.flatMap((o) => o.keys)] })
        toast.success(`${sizeText(gb)} freed`)
        onClose()
      }}
    >
      {options.length ? (
        <ul className="divide-y rounded-xl border">
          {options.map((o) => (
            <li key={o.id}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-[13px]">
                <Checkbox checked={chosen.includes(o.id)} onCheckedChange={(on) => setChosen(on === true ? [...chosen, o.id] : chosen.filter((x) => x !== o.id))} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{o.label}</span>
                  <span className="block text-xs text-muted-foreground">{o.hint}</span>
                </span>
                <b className="font-semibold tabular-nums">{sizeText(o.gb)}</b>
              </label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center justify-center gap-2 rounded-xl border border-dashed p-8 text-[13px] text-muted-foreground">
          <Check className="size-4 text-emerald-600" /> Everything is already clean.
        </p>
      )}
    </FormDialog>
  )
}

/** How full one clinic is. Turns amber at 80% and red at 95%, always with the number beside it. */
function Meter({ share, className }: { share: number; className?: string }) {
  return (
    <span className={cn("block h-2 overflow-hidden rounded-full bg-primary/15", className)}>
      <span className={cn("block h-full rounded-full", share >= 0.95 ? "bg-destructive" : share >= 0.8 ? "bg-amber-500" : "bg-primary")} style={{ width: `${Math.min(100, share * 100)}%` }} />
    </span>
  )
}

export function StorageModule() {
  const { branch, branchList } = useBranch()
  const { cleaned } = useClinicSettings()
  const [cleaning, setCleaning] = useState(false)

  const clinics = branchList.filter((b) => inFilter(b.id, branch))
  const raw = clinics.map((b) => branchStorage(b.id))
  const rows = raw.map((r) => {
    const used = { ...r.used }
    for (const c of CLEANUPS) if (cleaned.includes(`${r.branchId}:${c.id}`)) used[c.kind] -= freed(r, c)
    return { ...r, used }
  })
  const allotted = rows.reduce((n, r) => n + r.allotted, 0)
  const used = rows.reduce((n, r) => n + usedBy(r), 0)
  const kinds = KIND_IDS.map((id) => ({ id, ...STORAGE_KINDS[id], gb: rows.reduce((n, r) => n + r.used[id], 0), files: rows.reduce((n, r) => n + r.files[id], 0) }))
  const people = largestPatients(clinics.map((b) => b.id))
  const biggest = people[0]?.gb ?? 1

  const exportList = () => {
    const csv = [["Branch", "Type", "Files", "Size (GB)"], ...rows.flatMap((r) => KIND_IDS.map((k) => [clinics.find((b) => b.id === r.branchId)!.name, STORAGE_KINDS[k].label, r.files[k], r.used[k].toFixed(2)]))]
    const url = URL.createObjectURL(new Blob([csv.map((l) => l.map((v) => `"${v}"`).join(",")).join("\n")], { type: "text/csv" }))
    const a = Object.assign(document.createElement("a"), { href: url, download: `storage-${TODAY}.csv` })
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <OneScreen title="Storage">
      <section className="shrink-0 space-y-3 rounded-2xl border bg-card p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="mr-auto">
            <p className="text-[13px] text-muted-foreground">
              {isSeveral(branch) ? `${filterName(branch)}: ${clinics.length} ${clinics.length === 1 ? "clinic" : "clinics"}` : clinics[0]?.name} <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-xs">Sample figures</span>
            </p>
            <p className="text-2xl leading-tight font-semibold">
              {sizeText(used)} <span className="text-base font-normal text-muted-foreground">used of {sizeText(allotted)}</span>
            </p>
          </div>
          <p className="text-right">
            <span className="block text-lg leading-tight font-semibold text-emerald-700 dark:text-emerald-300">{sizeText(allotted - used)}</span>
            <span className="text-xs text-muted-foreground">left</span>
          </p>
          <BigButton icon={Download} onClick={exportList}>
            Export list
          </BigButton>
          <BigButton main icon={Sparkles} onClick={() => setCleaning(true)}>
            Clean up
          </BigButton>
        </div>
        <div role="img" aria-label={`${sizeText(used)} used of ${sizeText(allotted)}: ${kinds.map((k) => `${k.label} ${sizeText(k.gb)}`).join(", ")}`} className="flex h-5 gap-0.5 overflow-hidden rounded-md bg-muted">
          {kinds
            .filter((k) => k.gb > 0)
            .map((k) => (
              <Tip key={k.id} label={`${k.label}: ${sizeText(k.gb)}`} side="bottom">
                <span className={cn("h-full transition-opacity hover:opacity-80", k.color)} style={{ width: `${(k.gb / allotted) * 100}%` }} />
              </Tip>
            ))}
        </div>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3 xl:grid-cols-5">
          {kinds.map((k) => {
            const Icon = ICONS[k.id]
            return (
              <li key={k.id} className="flex items-center gap-2 text-[13px]">
                <span className={cn("h-8 w-1 shrink-0 rounded-full", k.color)} />
                <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{k.label}</span>
                  <span className="block text-xs text-muted-foreground tabular-nums">
                    {sizeText(k.gb)} · {formatNumber(k.files)} files
                  </span>
                </span>
              </li>
            )
          })}
        </ul>
      </section>

      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[1.6fr_1fr]">
        <Pane icon={Building2} title={isSeveral(branch) ? "Space for each clinic" : "Storage plan"} bodyClassName="overflow-x-auto p-0">
          <table className="w-full min-w-[34rem] text-[13px]">
            <thead className="sticky top-0 z-10 bg-muted text-left text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="px-3 py-2 font-semibold">Clinic</th>
                <th scope="col" className="px-3 py-2 font-semibold">Used</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Allotted</th>
                <th scope="col" className="px-3 py-2 text-right font-semibold">Left</th>
                <th scope="col" className="px-3 py-2 font-semibold">Valid till</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => {
                const total = usedBy(r)
                const share = total / r.allotted
                return (
                  <tr key={r.branchId}>
                    <th scope="row" className="px-3 py-2.5 text-left font-normal">
                      <span className="block font-medium">{clinics.find((b) => b.id === r.branchId)?.name}</span>
                      <span className="block text-xs text-muted-foreground">{r.plan}</span>
                    </th>
                    <td className="w-2/5 px-3 py-2.5">
                      <span className="mb-1 flex justify-between text-xs tabular-nums">
                        <span className="font-medium">{sizeText(total)}</span>
                        <span className="text-muted-foreground">
                          {share >= 0.8 && "Almost full · "}
                          {Math.round(share * 100)}%
                        </span>
                      </span>
                      <Meter share={share} />
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{sizeText(r.allotted)}</td>
                    <td className="px-3 py-2.5 text-right font-medium tabular-nums">{sizeText(r.allotted - total)}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{formatDate(r.expires)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </Pane>
        <Pane icon={Users} tone="teal" title="Patients with the most files" bodyClassName="p-0">
          <ul className="divide-y">
            {people.map(({ patient, gb, files }) => (
              <li key={patient.id}>
                <Link href={`/super-admin/patients/${patient.id}`} className="flex items-center gap-2.5 px-3 py-2 text-[13px] outline-none hover:bg-primary/5 focus-visible:bg-primary/10">
                  <PatientAvatar patient={patient} />
                  <span className="min-w-0 flex-1">
                    <span className="flex justify-between gap-2">
                      <span className="truncate font-medium">{patient.name}</span>
                      <span className="shrink-0 tabular-nums">{sizeText(gb)}</span>
                    </span>
                    <span className="mt-1 flex items-center gap-2">
                      <span className="block h-1.5 flex-1 overflow-hidden rounded-full bg-primary/15">
                        <span className="block h-full rounded-full bg-primary" style={{ width: `${(gb / biggest) * 100}%` }} />
                      </span>
                      <span className="w-14 text-right text-xs text-muted-foreground tabular-nums">{files} files</span>
                    </span>
                  </span>
                </Link>
              </li>
            ))}
            {!people.length && <li className="p-6 text-center text-[13px] text-muted-foreground">No files in this clinic yet.</li>}
          </ul>
        </Pane>
      </div>
      {cleaning && <CleanUpDialog rows={raw} cleaned={cleaned} onClose={() => setCleaning(false)} />}
    </OneScreen>
  )
}
