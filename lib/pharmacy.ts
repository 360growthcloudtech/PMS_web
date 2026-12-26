import { addDays, getPatient, inventory, prescriptions, staff, TODAY } from "@/lib/data"
import { isExpired, typeOf } from "@/lib/stock"
import type { InventoryItem, Prescription } from "@/lib/types"

export interface GivenLine {
  name: string
  qty: number
  unit: string
  /** Batch numbers it came from. */
  batch: string
}

/** Medicines handed to a patient, for a prescription or as a counter sale. */
export interface Given {
  id: string
  /** Missing on counter sales. */
  rxId?: string
  patientId: string
  branchId: string
  date: string
  lines: GivenLine[]
  /** Prescribed, but still to be given. */
  later: string[]
  billNumber?: string
  byId: string
}

export interface WaitingRx {
  rx: Prescription
  branchId: string
  /** What is still to be given; fewer than prescribed after giving a part. */
  medicines: Prescription["medicines"]
}

const plain = (name: string) => name.toLowerCase().replace(/\(retail\)|broad-spectrum|solution/g, "").replace(/\s+/g, " ").trim()

/** Doctors and the shelf do not always write a medicine the same way. */
export const itemFor = (name: string, stock: InventoryItem[]) => stock.find((i) => i.name === name) ?? stock.find((i) => typeOf(i.category) === "Drugs" && plain(i.name) === plain(name))

export const goodBatches = (i: InventoryItem) => i.batches.filter((b) => b.qty > 0 && !isExpired(b, TODAY))

const DAYS_IN = { day: 1, week: 7, month: 30 }

/** Packs to offer first: strips of ten for up to a month of the course, otherwise one. */
export function suggestedQty({ dosage, frequency, duration }: Prescription["medicines"][number], unit: string) {
  if (unit !== "strip") return 1
  const often = frequency.toLowerCase()
  const perDay = /weekly/.test(often) ? 1 / 7 : /twice a week/.test(often) ? 2 / 7 : /three/.test(often) ? 3 : /twice/.test(often) ? 2 : 1
  const [, n, word] = duration.toLowerCase().match(/(\d+)\s*(day|week|month)/) ?? []
  const days = Math.min(30, n ? Number(n) * DAYS_IN[word as keyof typeof DAYS_IN] : 30)
  return Math.max(1, Math.ceil(((parseFloat(dosage) || 1) * perDay * days) / 10))
}

/** Demo history: prescriptions up to two days ago count as given, the newer ones wait. */
export const GIVEN_BEFORE = addDays(TODAY, -1)

export function demoGiven(): Given[] {
  return prescriptions
    .filter((rx) => rx.date < GIVEN_BEFORE)
    .map((rx) => {
      const branchId = getPatient(rx.patientId)?.branchId ?? ""
      const shelf = inventory.filter((i) => i.branchId === branchId)
      return {
        id: `GV-${rx.id}`,
        rxId: rx.id,
        patientId: rx.patientId,
        branchId,
        date: rx.date,
        lines: rx.medicines.map((m) => {
          const item = itemFor(m.name, shelf)
          return { name: item?.name ?? m.name, qty: suggestedQty(m, item?.unit ?? ""), unit: item?.unit ?? "pack", batch: item ? (goodBatches(item)[0]?.no ?? "") : "" }
        }),
        later: [],
        byId: staff.find((s) => s.role === "pharmacist" && s.branchId === branchId)?.id ?? "",
      }
    })
}
