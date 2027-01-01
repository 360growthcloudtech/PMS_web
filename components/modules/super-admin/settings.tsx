"use client"

import { useState } from "react"
import { NumberInput } from "@mantine/core"
import { Building2, CalendarClock, FileSignature, Medal, Package, Pill } from "lucide-react"
import { toast } from "sonner"
import { Rule } from "@/components/modules/super-admin/setting-rule"
import { ClinicSettings } from "@/components/modules/super-admin/settings-clinic"
import { ConsentSettings } from "@/components/modules/super-admin/settings-consent"
import { type LevelDraft, LevelSettings } from "@/components/modules/super-admin/settings-levels"
import { Unready } from "@/components/unready"
import { useSaving } from "@/components/use-saving"
import { OneScreen, Pane, SaveBar, Segments } from "@/components/workbench"
import { api } from "@/lib/api/client"
import type { Branch, ClinicDetails, ConsentSetup, PatientLevel, RulesOfClinic } from "@/lib/api/clinic"
import { useShared } from "@/lib/api/list"
import { branchList, change, clinicDetails, clinicRules, consentSetup, patientLevels } from "@/lib/clinic-data"
import { cn } from "@/lib/utils"

const SECTIONS = [
  { id: "clinic", label: "Clinic details", hint: "Name, logo, GSTIN and contact", icon: Building2 },
  { id: "booking", label: "Booking", hint: "Confirming, cancelling and paying", icon: CalendarClock },
  { id: "levels", label: "Patient levels", hint: "Silver, Gold, VIP", icon: Medal },
  { id: "packages", label: "Packages", hint: "Reminder before the end", icon: Package },
  { id: "medicines", label: "Medicines", hint: "Alert before the expiry date", icon: Pill },
  { id: "consent", label: "Consent forms", hint: "Top of the form and fixed lines", icon: FileSignature },
] as const
type Section = (typeof SECTIONS)[number]["id"]
const LISTS = [clinicRules, consentSetup, branchList, clinicDetails, patientLevels]

export function SettingsModule() {
  const rules = useShared(clinicRules)
  const consent = useShared(consentSetup)
  const branches = useShared(branchList)
  const clinic = useShared(clinicDetails)
  const levels = useShared(patientLevels)
  if (!rules.data || !consent.data || !branches.data || !clinic.data || !levels.data)
    return <Unready title="Settings" problem={rules.problem ?? consent.problem ?? branches.problem ?? clinic.problem ?? levels.problem} retry={() => LISTS.forEach((list) => void list.reload())} />
  return <Settings clinic={clinic.data} levels={levels.data} rules={rules.data} consent={consent.data} branch={branches.data.find((b) => b.isOpen) ?? branches.data[0]} />
}

/** Empty while a number is being typed. */
type Draft = { [K in keyof RulesOfClinic]: RulesOfClinic[K] extends number ? number | string : RulesOfClinic[K] }

function Settings({ clinic, levels, rules, consent, branch }: { clinic: ClinicDetails; levels: PatientLevel[]; rules: RulesOfClinic; consent: ConsentSetup; branch?: Branch }) {
  const [section, setSection] = useState<Section>("clinic")
  const [clinicDraft, setClinicDraft] = useState<ClinicDetails | null>(null)
  const [levelsDraft, setLevelsDraft] = useState<LevelDraft[] | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const { busy, run } = useSaving()
  const now = draft ?? rules
  const set = (patch: Partial<Draft>) => setDraft({ ...now, ...patch })
  const { cancelBeforeMinutes: cancel, paymentHoldMinutes: hold, packageReminderDays: remind, expiryAlertDays: expiry } = now
  const problem = cancel === "" ? "Enter the time for cancelling" : hold === "" ? "Enter the time for paying" : remind === "" ? "Enter the days for the reminder" : expiry === "" ? "Enter the days for the expiry alert" : ""
  const isOn = (keys: (keyof RulesOfClinic)[]) => keys.some((key) => now[key] !== rules[key])
  const dirty: Record<Section, boolean> = { booking: isOn(["autoConfirm", "cancelBeforeMinutes", "paymentHoldMinutes"]), packages: isOn(["packageReminderDays"]), medicines: isOn(["expiryAlertDays"]), clinic: !!clinicDraft, levels: !!levelsDraft, consent: false }

  const save = () =>
    run(async () => {
      const rulesOfClinic = { autoConfirm: now.autoConfirm, cancelBeforeMinutes: Number(cancel), paymentHoldMinutes: Number(hold), packageReminderDays: Number(remind), expiryAlertDays: Number(expiry) }
      await change(api.settings.save({ rulesOfClinic }), clinicRules)
      setDraft(null)
      toast.success("Settings saved")
    })
  const footer = <SaveBar dirty={dirty.booking || dirty.packages || dirty.medicines} busy={busy} problem={problem} idle="Saved. They count for every branch." onDiscard={() => setDraft(null)} onSave={save} />

  return (
    <OneScreen title="Settings">
      <div className="grid min-h-0 flex-1 gap-3 md:grid-cols-[15rem_1fr]">
        <nav aria-label="Settings" className="rounded-2xl border bg-card p-2 shadow-xs max-md:flex max-md:overflow-x-auto md:overflow-y-auto">
          {SECTIONS.map(({ id, label, hint, icon: Icon }) => (
            <button key={id} type="button" aria-current={section === id || undefined} onClick={() => setSection(id)} className={cn("flex w-full shrink-0 items-center gap-2.5 rounded-xl border border-transparent p-2 text-left text-[13px]! outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring max-md:w-auto", section === id && "border-primary/40 bg-primary/10 hover:bg-primary/10")}>
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{label}</span>
                <span className="block truncate text-xs text-muted-foreground max-md:hidden">{hint}</span>
              </span>
              {dirty[id] && <span role="img" aria-label="Unsaved changes" title="Unsaved changes" className="size-2 shrink-0 rounded-full bg-amber-500" />}
            </button>
          ))}
        </nav>

        {section === "clinic" && <ClinicSettings saved={clinic} draft={clinicDraft} setDraft={setClinicDraft} />}
        {section === "levels" && <LevelSettings saved={levels} draft={levelsDraft} setDraft={setLevelsDraft} />}

        {section === "booking" && (
          <Pane icon={CalendarClock} title="Booking" note="For appointments that patients book in the app" footer={footer}>
            <div className="max-w-3xl divide-y">
              <Rule title="When a patient books" text={now.autoConfirm ? "The appointment is confirmed at once." : "It waits until your staff confirms it."}>
                <Segments label="When a patient books" options={[{ value: "auto", label: "Confirm at once" }, { value: "staff", label: "Staff confirms" }]} value={now.autoConfirm ? "auto" : "staff"} onChange={(v) => set({ autoConfirm: v === "auto" })} />
              </Rule>
              <Rule title="Cancelling" text={cancel === "" ? "How long before the visit a patient can still cancel." : Number(cancel) ? `A patient can cancel until ${timeText(Number(cancel))} before the visit.` : "A patient can cancel until the visit starts."}>
                <NumberInput size="sm" className="w-36" aria-label="Cancel until, minutes before" suffix=" minutes" min={0} max={10_080} clampBehavior="strict" allowDecimal={false} allowNegative={false} hideControls value={cancel} onChange={(v) => set({ cancelBeforeMinutes: v })} />
              </Rule>
              <Rule title="Paying" text={hold === "" ? "How long the time is kept while a patient pays." : `The time is kept for ${timeText(Number(hold))} while the patient pays. Then others can book it.`}>
                <NumberInput size="sm" className="w-36" aria-label="Keep the time while paying, minutes" suffix=" minutes" min={1} max={120} clampBehavior="strict" allowDecimal={false} allowNegative={false} hideControls value={hold} onChange={(v) => set({ paymentHoldMinutes: v })} />
              </Rule>
            </div>
          </Pane>
        )}

        {section === "packages" && (
          <Pane icon={Package} title="Packages" note="For packages that patients have bought" footer={footer}>
            <div className="max-w-3xl">
              <Rule title="Reminder" text={remind === "" ? "How many days before the end a patient is reminded." : `A patient with sessions left is reminded ${Number(remind) ? `${remind} ${Number(remind) === 1 ? "day" : "days"} before the package ends` : "on the last day of the package"}.`}>
                <NumberInput size="sm" className="w-36" aria-label="Remind, days before the end" suffix=" days" min={0} max={90} clampBehavior="strict" allowDecimal={false} allowNegative={false} hideControls value={remind} onChange={(v) => set({ packageReminderDays: v })} />
              </Rule>
            </div>
          </Pane>
        )}

        {section === "medicines" && (
          <Pane icon={Pill} title="Medicines" note="For the stock of every branch" footer={footer}>
            <div className="max-w-3xl">
              <Rule title="Expiry alert" text={expiry === "" ? "How many days before its expiry date a medicine is shown as ending soon." : `A medicine is shown as ending soon ${expiry} ${Number(expiry) === 1 ? "day" : "days"} before its expiry date.`}>
                <NumberInput size="sm" className="w-36" aria-label="Expiry alert, days before" suffix=" days" min={1} max={365} clampBehavior="strict" allowDecimal={false} allowNegative={false} hideControls value={expiry} onChange={(v) => set({ expiryAlertDays: v })} />
              </Rule>
            </div>
          </Pane>
        )}

        {/* Stays there while hidden, so nothing typed is lost. */}
        <div hidden={section !== "consent"} className={cn("min-h-0", section === "consent" && "grid")}>
          <ConsentSettings setup={consent} branch={branch} />
        </div>
      </div>
    </OneScreen>
  )
}

/** 90 as "1 hour 30 minutes". */
function timeText(minutes: number) {
  const part = (n: number, word: string) => (n ? `${n} ${word}${n === 1 ? "" : "s"}` : "")
  return [part(Math.floor(minutes / 60), "hour"), part(minutes % 60, "minute")].filter(Boolean).join(" ")
}
