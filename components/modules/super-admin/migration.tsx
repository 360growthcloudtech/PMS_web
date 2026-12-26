"use client"

import { useState } from "react"
import { ArrowLeft, ArrowRight, CalendarDays, Check, CloudUpload, Columns3, DatabaseZap, ListChecks, Package, Receipt, SlidersHorizontal, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Pane, SwitchRow, TONES } from "@/components/workbench"
import { formatNumber } from "@/lib/format"
import { cn } from "@/lib/utils"

// Design only: no file is read yet, and every figure here is a sample.

const STEPS = ["Upload", "Map columns", "Validate", "Import"]
const FILE = "legacy_patients_2019_2026.csv"
const TOTAL = 52_418

const KINDS = [
  { label: "Patients", columns: "Name, mobile, email, date of birth, gender, branch", icon: Users, tone: "blue", done: 38_412, all: 49_872 },
  { label: "Visits", columns: "Patient, date, doctor, procedure, notes", icon: CalendarDays, tone: "violet", done: 141_220, all: 212_904 },
  { label: "Invoices", columns: "Patient, bill number, date, amount, paid", icon: Receipt, tone: "emerald", done: 96_003, all: 188_351 },
  { label: "Packages", columns: "Patient, package, sessions bought and used", icon: Package, tone: "amber", done: 4_210, all: 9_877 },
] as const

const SKIP = "skip"
const FIELDS: Record<string, string> = { name: "Name", phone: "Mobile", email: "Email", dob: "Date of birth", gender: "Gender", registeredOn: "Registered on", branchId: "Branch", [SKIP]: "Do not import" }
const COLUMNS = [
  { source: "Patient Name", sample: "Asha Verma", field: "name" },
  { source: "Mobile No", sample: "9820012345", field: "phone" },
  { source: "Email ID", sample: "asha@example.com", field: "email" },
  { source: "DOB", sample: "14/08/1991", field: "dob" },
  { source: "Gender", sample: "F", field: "gender" },
  { source: "Reg Date", sample: "02/03/2021", field: "registeredOn" },
  { source: "Branch", sample: "Bandra", field: "branchId" },
  { source: "Remarks", sample: "Prefers evenings", field: SKIP },
]

const RESULTS = [
  { label: "Ready to import", n: 49_872, tone: "bg-emerald-500" },
  { label: "Duplicate mobile, will merge", n: 1_934, tone: "bg-amber-500" },
  { label: "Missing mobile number", n: 418, tone: "bg-sky-500" },
  { label: "Invalid date of birth", n: 194, tone: "bg-rose-500" },
]

const RULES = [
  { label: "Merge duplicates", hint: "Same mobile number, one patient" },
  { label: "Add +91 to mobiles", hint: "All numbers in one format" },
  { label: "Generate UHID", hint: "For every patient" },
  { label: "Welcome WhatsApp", hint: "Sent once the import is done" },
]

function Steps({ step, onChange }: { step: number; onChange: (step: number) => void }) {
  return (
    <ol className="grid grid-cols-2 gap-1 rounded-2xl border bg-card p-1 shadow-xs sm:grid-cols-4">
      {STEPS.map((label, i) => (
        <li key={label}>
          <button
            type="button"
            aria-current={i === step ? "step" : undefined}
            onClick={() => onChange(i)}
            className={cn(
              "flex h-9 w-full items-center gap-2 rounded-xl px-2 text-[13px]! font-medium! text-muted-foreground transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
              i < step && "text-primary",
              i === step && "bg-primary text-primary-foreground hover:bg-primary"
            )}
          >
            <span className={cn("grid size-5 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold", i < step && "bg-primary/10", i === step && "bg-white/20")}>{i < step ? <Check className="size-3" aria-label="Done" /> : i + 1}</span>
            {label}
          </button>
        </li>
      ))}
    </ol>
  )
}

export function MigrationPage() {
  const [step, setStep] = useState(0)
  const [rules, setRules] = useState([true, true, true, false])
  const [mapping, setMapping] = useState(() => COLUMNS.map((c) => c.field))

  const back = (
    <Button variant="outline" size="sm" className="mr-auto text-[13px]!" onClick={() => setStep(step - 1)}>
      <ArrowLeft /> Back
    </Button>
  )

  return (
    <div className="flex min-w-0 flex-col gap-3 md:-my-2">
      <h1 className="sr-only">Data migration</h1>
      <Steps step={step} onChange={setStep} />
      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
        {step === 0 && (
          <Pane icon={CloudUpload} title="Upload your old records" note="CSV or Excel, up to 500 MB per file" bodyClassName="space-y-2">
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                setStep(1)
              }}
              className="flex flex-wrap items-center gap-3 rounded-xl border-2 border-dashed border-primary/30 bg-primary/5 px-4 py-3"
            >
              <CloudUpload className="size-6 shrink-0 text-primary" aria-hidden />
              <p className="min-w-40 flex-1 text-sm font-medium">Drop a file from your current software here</p>
              <Button size="sm" className="text-[13px]!" onClick={() => setStep(1)}>
                Choose file
              </Button>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2">
              {KINDS.map(({ label, columns, icon: Icon, tone }) => (
                <li key={label} className="flex items-center gap-2.5 rounded-xl border px-3 py-2">
                  <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", TONES[tone])}>
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium">{label}</p>
                    <p className="text-xs text-muted-foreground">{columns}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Pane>
        )}

        {step === 1 && (
          <Pane
            icon={Columns3}
            title={FILE}
            note={`${formatNumber(TOTAL)} rows · ${COLUMNS.length} columns`}
            bodyClassName="p-0"
            footer={
              <>
                {back}
                <Button size="sm" className="text-[13px]!" onClick={() => setStep(2)}>
                  Check records <ArrowRight />
                </Button>
              </>
            }
          >
            <ul className="divide-y">
              {COLUMNS.map((c, i) => (
                <li key={c.source} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-3 py-1.5">
                  <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                    <span className="text-[13px] font-medium">{c.source}</span>
                    <span className="truncate text-xs text-muted-foreground">{c.sample}</span>
                  </div>
                  <ArrowRight className="size-3.5 text-muted-foreground" aria-hidden />
                  <Select value={mapping[i]} onValueChange={(v) => setMapping(mapping.map((m, x) => (x === i ? v : m)))}>
                    <SelectTrigger size="sm" className={cn("w-full text-[13px]", mapping[i] === SKIP && "text-muted-foreground")} aria-label={`${c.source} goes to`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(FIELDS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </li>
              ))}
            </ul>
          </Pane>
        )}

        {step === 2 && (
          <Pane
            icon={ListChecks}
            title="Dry run result"
            note="Nothing is saved until you start the import"
            bodyClassName="space-y-3"
            footer={
              <>
                {back}
                <Button size="sm" className="text-[13px]!" onClick={() => setStep(3)}>
                  <DatabaseZap /> Start import
                </Button>
              </>
            }
          >
            <div className="flex h-2.5 gap-0.5 overflow-hidden rounded-full" aria-hidden>
              {RESULTS.map((r) => (
                <div key={r.label} className={cn("min-w-1.5", r.tone)} style={{ flexGrow: r.n, flexBasis: 0 }} />
              ))}
            </div>
            <dl className="grid gap-2 sm:grid-cols-2">
              {RESULTS.map((r) => (
                <div key={r.label} className="flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[13px]">
                  <span className={cn("size-2.5 shrink-0 rounded-full", r.tone)} aria-hidden />
                  <dt className="min-w-0 flex-1">{r.label}</dt>
                  <dd className="text-base font-semibold tabular-nums">{formatNumber(r.n)}</dd>
                </div>
              ))}
            </dl>
          </Pane>
        )}

        {step === 3 && (
          <Pane icon={DatabaseZap} title="Importing…" note="Runs in the background. You can leave this page." bodyClassName="grid gap-2 sm:grid-cols-2">
            {KINDS.map(({ label, icon: Icon, tone, done, all }) => (
              <div key={label} className="flex items-center gap-2.5 rounded-xl border px-3 py-2.5">
                <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg", TONES[tone])}>
                  <Icon className="size-4" aria-hidden />
                </span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex justify-between gap-2 text-[13px]">
                    <span className="font-medium">{label}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {formatNumber(done)} / {formatNumber(all)}
                    </span>
                  </div>
                  <Progress value={(done / all) * 100} aria-label={`${label} imported`} />
                </div>
              </div>
            ))}
          </Pane>
        )}

        <Pane icon={SlidersHorizontal} tone="teal" title="Import rules" note="Applied to every record" bodyClassName="space-y-3">
          {RULES.map((r, i) => (
            <SwitchRow key={r.label} label={r.label} hint={r.hint} checked={rules[i]} onChange={(on) => setRules(rules.map((x, n) => (n === i ? on : x)))} />
          ))}
        </Pane>
      </div>
    </div>
  )
}
