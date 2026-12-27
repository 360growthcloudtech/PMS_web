import { categoryKey } from "@/lib/categories"
import { addDays, appointments, getPatient, getProcedure, packages, staff, TODAY } from "@/lib/data"
import { PACKAGE_PLANS, sellsPlan, separatePrice } from "@/lib/packages"
import type { PackageItem, PatientPackage } from "@/lib/types"

/** Where an offer stands. "won" means the package was sold. */
export type ProposalStage = "quoted" | "thinking" | "emi" | "won" | "lost"
export type OpenStage = Exclude<ProposalStage, "won" | "lost">

/** A package offered to a patient after a consultation. */
export interface Proposal {
  id: string
  patientId: string
  doctorId: string
  branchId: string
  name: string
  items: PackageItem[]
  planId?: string
  /** Before tax. */
  price: number
  /** How long the patient has to use it once bought. */
  months: number
  stage: ProposalStage
  createdOn: string
  /** When to speak to the patient next. */
  followUpOn: string
  lostReason?: string
}

export const LOST_REASONS = ["Too expensive", "Wants to wait", "Went elsewhere"]
export const isOpen = (p: Proposal): p is Proposal & { stage: OpenStage } => p.stage !== "won" && p.stage !== "lost"
export const itemsText = (items: PackageItem[]) => items.map((i) => `${getProcedure(i.procedureId)?.name ?? "Treatment"} × ${i.sessions}`).join(" + ")

export interface Sale {
  id: string
  patientId: string
  branchId: string
  date: string
  amount: number
  parts: PatientPackage[]
}

/** Packages bought together (one for each treatment of a plan) count as one sale. Newest first. */
export function salesOf(list: PatientPackage[]): Sale[] {
  return [...Map.groupBy(list, (p) => `${p.patientId}:${p.purchasedOn}`)]
    .map(([id, parts]) => ({ id, patientId: parts[0].patientId, branchId: parts[0].branchId, date: parts[0].purchasedOn, amount: parts.reduce((n, p) => n + p.amount, 0), parts }))
    .sort((a, b) => b.date.localeCompare(a.date))
}

const SUITS: Record<string, string[]> = { Hair: ["PR-03", "PR-04", "PR-06"], Skin: ["PR-12", "PR-11", "PR-15"], Wellness: ["PR-16", "PR-09"] }
const MIX: ProposalStage[] = ["quoted", "thinking", "quoted", "emi", "thinking", "quoted", "lost"]
const OPEN_COUNT = 36

/** Sample offers for the demo, made from its consultations and package sales. */
function sample(): Proposal[] {
  const holders = new Set(packages.map((p) => p.patientId))
  const seen = new Set<string>()
  const consults = appointments
    .filter((a) => a.type === "Consultation" && a.status === "Completed" && a.date >= addDays(TODAY, -21) && !holders.has(a.patientId))
    .toSorted((a, b) => b.date.localeCompare(a.date))
    .filter((a) => !seen.has(a.patientId) && seen.add(a.patientId))
  const step = Math.max(1, Math.floor(consults.length / OPEN_COUNT))
  const offered = consults
    .filter((_, i) => i % step === 0)
    .slice(0, OPEN_COUNT)
    .map((a, i): Proposal => {
      const suits = SUITS[categoryKey(getProcedure(a.procedureId)?.category ?? "Skin")] ?? SUITS.Skin
      const plan = i % 3 === 0 ? PACKAGE_PLANS.find((p) => sellsPlan(p, a.branchId) && p.items.some((x) => suits.includes(x.procedureId))) : undefined
      const items = plan?.items ?? [{ procedureId: suits[i % suits.length], sessions: 4 + (i % 3) * 2 }]
      const stage = MIX[i % MIX.length]
      const next = addDays(TODAY, ((i * 5) % 9) - 3)
      return {
        id: `PO-${i + 1}`,
        patientId: a.patientId,
        doctorId: a.doctorId,
        branchId: a.branchId,
        name: plan?.name ?? itemsText(items),
        items,
        planId: plan?.id,
        price: plan?.price ?? Math.round((separatePrice(items) * 0.9) / 500) * 500,
        months: plan?.months ?? 12,
        stage,
        createdOn: a.date,
        followUpOn: next > a.date ? next : addDays(a.date, 1),
        lostReason: stage === "lost" ? LOST_REASONS[i % LOST_REASONS.length] : undefined,
      }
    })
  const sold = salesOf(packages.filter((p) => p.purchasedOn >= addDays(TODAY, -45))).map((s, i): Proposal => {
    const doctors = staff.filter((d) => d.role === "doctor" && d.branchId === s.branchId)
    return {
      id: `PO-S${i + 1}`,
      patientId: s.patientId,
      doctorId: doctors[i % Math.max(1, doctors.length)]?.id ?? "",
      branchId: s.branchId,
      name: s.parts.map((p) => p.name).join(" + "),
      items: s.parts.map((p) => ({ procedureId: p.procedureId, sessions: p.totalSessions })),
      price: s.amount,
      months: 12,
      stage: "won",
      createdOn: addDays(s.date, -(2 + (i % 5))),
      followUpOn: s.date,
    }
  })
  return [...offered, ...sold]
}

export const PROPOSALS = sample()

/** Opens WhatsApp with the offer written out; undefined without a usable number. */
export function whatsappOffer(p: Proposal, total: string) {
  const patient = getPatient(p.patientId)
  const number = patient?.phone.replace(/\D/g, "")
  if (!patient || !number) return undefined
  const text = `Hello ${patient.name}, here is the treatment plan we spoke about: ${p.name}, ${total} including GST. Would you like to go ahead, or shall we call you with any questions?`
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`
}
