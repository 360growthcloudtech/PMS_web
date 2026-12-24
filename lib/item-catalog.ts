import type { InventoryItem } from "@/lib/types"

type Category = InventoryItem["category"]

/** What kind of drug it is, with the unit it is usually kept in. */
export const DRUG_FORMS: Record<string, { unit: string; category: Category }> = {
  Tablet: { unit: "strip", category: "Medicine" },
  Capsule: { unit: "strip", category: "Medicine" },
  Syrup: { unit: "bottle", category: "Medicine" },
  Injection: { unit: "vial", category: "Injectable" },
  Cream: { unit: "tube", category: "Topical" },
  Gel: { unit: "tube", category: "Topical" },
  Ointment: { unit: "tube", category: "Topical" },
  Lotion: { unit: "bottle", category: "Topical" },
  Solution: { unit: "bottle", category: "Topical" },
  Serum: { unit: "bottle", category: "Topical" },
  "Face wash": { unit: "tube", category: "Topical" },
  Shampoo: { unit: "bottle", category: "Topical" },
  Sunscreen: { unit: "tube", category: "Topical" },
  Powder: { unit: "bottle", category: "Topical" },
}

/** Items stocked before drug details were kept: judged by category and unit. */
export function drugForm(i: Pick<InventoryItem, "category" | "unit" | "drug">) {
  if (i.drug) return i.drug.form
  if (i.category === "Injectable") return "Injection"
  return { strip: "Tablet", tube: "Cream", bottle: "Solution" }[i.unit] ?? "Tablet"
}

export type CatalogItem = Pick<InventoryItem, "name" | "manufacturer" | "category" | "unit" | "drug">

const drug = (name: string, manufacturer: string, form: keyof typeof DRUG_FORMS, strength = "", unit = DRUG_FORMS[form].unit): CatalogItem => ({ name, manufacturer, category: DRUG_FORMS[form].category, unit, drug: { form, strength, prescribe: true, instructions: "" } })

// A short sample for the demo. The real list should come from a licensed medicine database.
export const ITEM_CATALOG: CatalogItem[] = [
  drug("Ahaglow Face Wash 50gm", "Torrent Pharmaceuticals Ltd", "Face wash", "1% w/w"),
  drug("Allegra 120mg", "Sanofi India Ltd", "Tablet", "120 mg"),
  drug("Adaferin Gel 15gm", "Galderma India Pvt Ltd", "Gel", "0.1% w/w"),
  drug("Azithral 500", "Alembic Pharmaceuticals Ltd", "Tablet", "500 mg"),
  drug("Candid Cream 20gm", "Glenmark Pharmaceuticals Ltd", "Cream", "1% w/w"),
  drug("Canditral 100", "Glenmark Pharmaceuticals Ltd", "Capsule", "100 mg"),
  drug("Cetaphil Gentle Skin Cleanser 125ml", "Galderma India Pvt Ltd", "Lotion"),
  drug("Doxy-1", "USV Pvt Ltd", "Capsule", "100 mg"),
  drug("Finpecia 1mg", "Cipla Ltd", "Tablet", "1 mg"),
  drug("Forcan 150", "Cipla Ltd", "Tablet", "150 mg"),
  drug("Ketomac Shampoo 110ml", "Torrent Pharmaceuticals Ltd", "Shampoo", "2% w/v"),
  drug("La Shield Sunscreen Gel 50gm", "Glenmark Pharmaceuticals Ltd", "Sunscreen", "SPF 40"),
  drug("Mintop 5% Solution 60ml", "Dr. Reddy's Laboratories Ltd", "Solution", "5% w/v"),
  drug("Momate Cream 15gm", "Glenmark Pharmaceuticals Ltd", "Cream", "0.1% w/w"),
  drug("Sotret 20", "Sun Pharmaceutical Industries Ltd", "Capsule", "20 mg"),
  drug("Suncros Gel SPF 50", "Sun Pharmaceutical Industries Ltd", "Sunscreen", "SPF 50"),
  drug("T-Bact Ointment 5gm", "GlaxoSmithKline Pharmaceuticals Ltd", "Ointment", "2% w/w"),
  drug("Terbicip 250", "Cipla Ltd", "Tablet", "250 mg"),
  drug("Tugain 5% Solution 60ml", "Cipla Ltd", "Solution", "5% w/v"),
  drug("Venusia Max Lotion 300gm", "Dr. Reddy's Laboratories Ltd", "Lotion"),
  drug("Zocon 150", "FDC Ltd", "Tablet", "150 mg"),
  { name: "Disposable Syringe 5ml", manufacturer: "Hindustan Syringes & Medical Devices Ltd", category: "Disposable", unit: "piece" },
  { name: "Micropore Tape 1 inch", manufacturer: "3M India Ltd", category: "Disposable", unit: "roll" },
  { name: "Insulin Syringe 1ml", manufacturer: "Becton Dickinson India Pvt Ltd", category: "Disposable", unit: "piece" },
]
