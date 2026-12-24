import { branches, patients } from "@/lib/data"

// Sample figures: there is no file server yet, so nothing here is measured.

export const STORAGE_KINDS = {
  photos: { label: "Clinical photos", color: "bg-[#257de0] dark:bg-[#338ced]" },
  files: { label: "Reports & files", color: "bg-[#f47230] dark:bg-[#e76624]" },
  consents: { label: "Consent forms", color: "bg-[#00b894] dark:bg-[#00a888]" },
  bills: { label: "Bills & prescriptions", color: "bg-[#f2a600] dark:bg-[#d28e05]" },
  chat: { label: "Chat attachments", color: "bg-[#ee7fac] dark:bg-[#e24d8b]" },
}
export type StorageKind = keyof typeof STORAGE_KINDS
export const KIND_IDS = Object.keys(STORAGE_KINDS) as StorageKind[]

/** All sizes are in GB. */
export interface BranchStorage {
  branchId: string
  plan: string
  allotted: number
  expires: string
  used: Record<StorageKind, number>
  files: Record<StorageKind, number>
}

const SEEDS: [plan: string, allotted: number, expires: string, sizes: number[], files: number[]][] = [
  ["Clinic 50", 50, "2027-03-31", [24.6, 6.2, 2.1, 1.4, 0.9], [8420, 1960, 1240, 6380, 410]],
  ["Clinic 50", 50, "2027-03-31", [31.8, 7.4, 2.6, 1.7, 1.1], [10960, 2310, 1505, 7240, 520]],
  ["Clinic 25", 25, "2026-12-31", [10.2, 3.1, 1.2, 0.8, 0.4], [3510, 940, 690, 3120, 180]],
]
const EMPTY: (typeof SEEDS)[number] = ["Starter 5", 5, "2027-09-30", [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]

export function branchStorage(branchId: string): BranchStorage {
  const [plan, allotted, expires, sizes, files] = SEEDS[branches.findIndex((b) => b.id === branchId)] ?? EMPTY
  const by = (list: number[]) => Object.fromEntries(KIND_IDS.map((k, i) => [k, list[i]])) as Record<StorageKind, number>
  return { branchId, plan, allotted, expires, used: by(sizes), files: by(files) }
}

/** What can go without touching any patient record. */
export const CLEANUPS: { id: string; label: string; hint: string; kind: StorageKind; share: number }[] = [
  { id: "duplicates", label: "Duplicate photos", hint: "Exact copies; one of each stays", kind: "photos", share: 0.08 },
  { id: "bin", label: "Files in the bin", hint: "Deleted by staff more than 30 days ago", kind: "files", share: 0.12 },
  { id: "uploads", label: "Unfinished uploads", hint: "Parts of files that never finished", kind: "chat", share: 0.2 },
]

export const round1 = (n: number) => Math.round(n * 10) / 10
export const sizeText = (gb: number) => (gb >= 1 || gb === 0 ? `${round1(gb)} GB` : `${Math.round(gb * 1000)} MB`)

export const usedBy = (s: BranchStorage) => KIND_IDS.reduce((n, k) => n + s.used[k], 0)

/** Patients whose files take the most room. */
export const largestPatients = (branchIds: string[]) =>
  branchIds
    .flatMap((id) => (usedBy(branchStorage(id)) ? patients.filter((p) => p.branchId === id).slice(0, 8).map((patient, i) => ({ patient, gb: 0.86 / (1 + i * 0.35) + (id.charCodeAt(3) % 7) / 60, files: 210 - i * 19 })) : []))
    .sort((a, b) => b.gb - a.gb)
    .slice(0, 8)
