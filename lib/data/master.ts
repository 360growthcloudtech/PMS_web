// Master data: branches, staff, procedures, rooms, inventory and message templates.
import type {
  Branch,
  InventoryItem,
  MessageTemplate,
  Procedure,
  Room,
  Staff,
} from "@/lib/types"
import { DAYS, weekOf } from "@/lib/schedule"
import { withBatches } from "@/lib/stock"

export const ORGANISATION = {
  name: "Skinfinity Derma",
  tagline: "Beauty Beyond Skin",
  gstin: "27AAKCS4821M1Z5",
  supportPhone: "+91 22 4890 1200",
  website: "skinfinityderma.in",
}

export const branches: Branch[] = [
  {
    id: "BR-MUM",
    name: "Bandra West",
    code: "MUM",
    city: "Mumbai",
    zone: "West",
    address: "2nd Floor, Linking Road, Bandra West, Mumbai 400050",
    phone: "+91 22 4890 1201",
    manager: "Rahul Verma",
    openingHours: "09:00 – 20:00",
    status: "Active",
  },
  {
    id: "BR-DEL",
    name: "South Extension",
    code: "DEL",
    city: "New Delhi",
    zone: "North",
    address: "E-14, South Extension Part II, New Delhi 110049",
    phone: "+91 11 4170 3302",
    manager: "Priya Nair",
    openingHours: "10:00 – 20:00",
    status: "Active",
  },
  {
    id: "BR-BLR",
    name: "Indiranagar",
    code: "BLR",
    city: "Bengaluru",
    zone: "South",
    address: "100 Feet Road, HAL 2nd Stage, Indiranagar, Bengaluru 560038",
    phone: "+91 80 4562 7703",
    manager: "Karthik Rao",
    openingHours: "09:30 – 19:30",
    status: "Active",
  },
  {
    id: "BR-PUN",
    name: "Koregaon Park",
    code: "PUN",
    city: "Pune",
    zone: "West",
    address: "Lane 6, North Main Road, Koregaon Park, Pune 411001",
    phone: "+91 20 4011 8804",
    manager: "Sneha Kulkarni",
    openingHours: "10:00 – 19:00",
    status: "Onboarding",
  },
  {
    id: "BR-KOL",
    name: "Park Street",
    code: "KOL",
    city: "Kolkata",
    zone: "East",
    address: "18, Park Street, Taltala, Kolkata 700016",
    phone: "+91 33 4022 9905",
    manager: "Anirban Sen",
    openingHours: "10:00 – 19:30",
    status: "Active",
  },
]

export const procedures: Procedure[] = [
  { id: "PR-01", name: "Dermatology Consultation", category: "Skin", price: 1000, duration: 20, roomType: "Consultation", consumables: [], gst: 18, active: true },
  { id: "PR-02", name: "Trichology Consultation", category: "Hair", price: 1000, duration: 20, roomType: "Consultation", consumables: [], gst: 18, active: true },
  { id: "PR-03", name: "PRP Hair Therapy", category: "Hair", price: 6500, duration: 60, roomType: "Procedure", consumables: [{ itemId: "IN-04", qty: 1 }, { itemId: "IN-06", qty: 2 }], gst: 18, active: true },
  { id: "PR-04", name: "GFC Hair Treatment", category: "Hair", price: 9500, duration: 75, roomType: "Procedure", consumables: [{ itemId: "IN-05", qty: 1 }, { itemId: "IN-06", qty: 2 }], gst: 18, active: true },
  { id: "PR-05", name: "FUE Hair Transplant", category: "Hair", price: 95000, duration: 360, roomType: "Hair Transplant", consumables: [{ itemId: "IN-07", qty: 1 }, { itemId: "IN-06", qty: 6 }], gst: 18, active: true },
  { id: "PR-06", name: "Mesotherapy (Scalp)", category: "Hair", price: 4500, duration: 45, roomType: "Procedure", consumables: [{ itemId: "IN-08", qty: 1 }], gst: 18, active: true },
  { id: "PR-07", name: "Botox – Forehead", category: "Aesthetic", price: 18000, duration: 30, roomType: "Procedure", consumables: [{ itemId: "IN-01", qty: 1 }, { itemId: "IN-06", qty: 1 }], gst: 18, active: true },
  { id: "PR-08", name: "Dermal Fillers – Lips", category: "Aesthetic", price: 28000, duration: 45, roomType: "Procedure", consumables: [{ itemId: "IN-02", qty: 1 }, { itemId: "IN-06", qty: 1 }], gst: 18, active: true, notes: "For 1 ml. Numbing cream is included." },
  { id: "PR-09", name: "HydraFacial", category: "Aesthetic", price: 5500, duration: 50, roomType: "Procedure", consumables: [{ itemId: "IN-09", qty: 1 }], gst: 18, active: true, notes: "One session. Serum and mask are included." },
  { id: "PR-10", name: "Thread Lift", category: "Aesthetic", price: 45000, duration: 90, roomType: "OT", consumables: [{ itemId: "IN-03", qty: 4 }, { itemId: "IN-06", qty: 2 }], gst: 18, active: true },
  { id: "PR-11", name: "Chemical Peel", category: "Skin", price: 3500, duration: 40, roomType: "Procedure", consumables: [{ itemId: "IN-10", qty: 1 }], gst: 18, active: true, notes: "One session. A patch test is done first, free of charge." },
  { id: "PR-12", name: "Acne Scar Microneedling", category: "Skin", price: 7500, duration: 60, roomType: "Procedure", consumables: [{ itemId: "IN-11", qty: 1 }], gst: 18, active: true },
  { id: "PR-13", name: "Laser Hair Reduction – Full Face", category: "Laser", price: 4000, duration: 30, roomType: "Laser", consumables: [{ itemId: "IN-12", qty: 1 }], gst: 18, active: true, notes: "One session. Most people need 6 to 8." },
  { id: "PR-14", name: "Laser Hair Reduction – Full Body", category: "Laser", price: 22000, duration: 120, roomType: "Laser", consumables: [{ itemId: "IN-12", qty: 3 }], gst: 18, active: true },
  { id: "PR-15", name: "Q-Switch Laser Toning", category: "Laser", price: 6000, duration: 40, roomType: "Laser", consumables: [{ itemId: "IN-12", qty: 1 }], gst: 18, active: true },
  { id: "PR-16", name: "IV Glutathione Drip", category: "Wellness", price: 8000, duration: 45, roomType: "Procedure", consumables: [{ itemId: "IN-13", qty: 1 }, { itemId: "IN-06", qty: 1 }], gst: 18, active: true, notes: "One drip. A blood report from the last 3 months is needed." },
  { id: "PR-17", name: "Diet & Nutrition Counselling", category: "Wellness", price: 1500, duration: 30, roomType: "Consultation", consumables: [], gst: 18, active: true },
  { id: "PR-18", name: "Carbon Laser Facial", category: "Laser", price: 5000, duration: 45, roomType: "Laser", consumables: [{ itemId: "IN-14", qty: 1 }], gst: 18, active: false },
]

const roomTemplate: { name: string; type: Room["type"]; equipment: string }[] = [
  { name: "Consult 1", type: "Consultation", equipment: "Dermatoscope, Wood's lamp" },
  { name: "Consult 2", type: "Consultation", equipment: "Dermatoscope, Trichoscope" },
  { name: "Procedure A", type: "Procedure", equipment: "Centrifuge, Derma pen" },
  { name: "Procedure B", type: "Procedure", equipment: "HydraFacial MD, Steamer" },
  { name: "Laser Suite", type: "Laser", equipment: "Diode 808nm, Q-Switch Nd:YAG" },
  { name: "Minor OT", type: "OT", equipment: "OT table, Monitor, Autoclave" },
  { name: "HT Suite", type: "Hair Transplant", equipment: "FUE motor, Microscopes" },
]

export const rooms: Room[] = branches.flatMap((b, bi) =>
  roomTemplate.map((r, ri) => ({
    id: `RM-${b.code}-${ri + 1}`,
    name: r.name,
    branchId: b.id,
    type: r.type,
    equipment: r.equipment,
    status: (["Available", "Occupied", "Available", "Cleaning", "Occupied", "Available", "Maintenance"] as const)[
      (ri + bi * 2) % 7
    ],
  }))
)

type StaffSeed = Omit<Staff, "id" | "email" | "branchId" | "joinedOn" | "status" | "rating" | "hours"> & {
  branch: number
  timings?: string
  workingDays?: string
}

const staffSeeds: StaffSeed[] = [
  // Mumbai
  { name: "Dr. Meera Kapoor", role: "doctor", branch: 0, phone: "+91 98200 11001", speciality: "Cosmetic Dermatology", qualification: "MBBS, MD (Dermatology)", experience: 14, fee: 1500, timings: "10:00 – 18:00", workingDays: "Mon – Sat", procedures: ["PR-01", "PR-07", "PR-08", "PR-10", "PR-12"] },
  { name: "Dr. Arjun Mehta", role: "doctor", branch: 0, phone: "+91 98200 11002", speciality: "Trichology & Hair Restoration", qualification: "MBBS, DDVL, FISHRS", experience: 11, fee: 1200, timings: "11:00 – 19:00", workingDays: "Tue – Sun", procedures: ["PR-02", "PR-03", "PR-04", "PR-05", "PR-06"] },
  { name: "Dr. Sana Qureshi", role: "doctor", branch: 0, phone: "+91 98200 11003", speciality: "Laser & Pigmentation", qualification: "MBBS, MD (DVL)", experience: 8, fee: 1000, timings: "09:00 – 15:00", workingDays: "Mon – Fri", procedures: ["PR-01", "PR-11", "PR-13", "PR-14", "PR-15"] },
  { name: "Neha Joshi", role: "therapist", branch: 0, phone: "+91 98200 11004", speciality: "Laser Therapist", experience: 6, procedures: ["PR-13", "PR-14", "PR-15", "PR-09"] },
  { name: "Rohan Desai", role: "therapist", branch: 0, phone: "+91 98200 11005", speciality: "Hair Therapist", experience: 4, procedures: ["PR-03", "PR-04", "PR-06"] },
  { name: "Kavya Iyer", role: "therapist", branch: 0, phone: "+91 98200 11006", speciality: "Skin Therapist", experience: 3, procedures: ["PR-09", "PR-11", "PR-16"] },
  { name: "Pooja Shetty", role: "counsellor", branch: 0, phone: "+91 98200 11007", speciality: "Patient Counsellor", experience: 5 },
  { name: "Imran Shaikh", role: "pharmacist", branch: 0, phone: "+91 98200 11008", qualification: "B.Pharm", experience: 7 },
  { name: "Rahul Verma", role: "manager", branch: 0, phone: "+91 98200 11009", experience: 9 },
  { name: "Ayesha Khan", role: "receptionist", branch: 0, phone: "+91 98200 11010", experience: 2 },
  // Delhi
  { name: "Dr. Vikram Sethi", role: "doctor", branch: 1, phone: "+91 98110 22001", speciality: "Hair Transplant Surgery", qualification: "MBBS, MS, MCh (Plastic)", experience: 16, fee: 2000, timings: "10:00 – 17:00", workingDays: "Mon – Sat", procedures: ["PR-02", "PR-05", "PR-03", "PR-04"] },
  { name: "Dr. Ritu Bansal", role: "doctor", branch: 1, phone: "+91 98110 22002", speciality: "Clinical Dermatology", qualification: "MBBS, MD (Dermatology)", experience: 12, fee: 1200, timings: "12:00 – 20:00", workingDays: "Mon – Sat", procedures: ["PR-01", "PR-11", "PR-12", "PR-07", "PR-09"] },
  { name: "Dr. Kabir Anand", role: "doctor", branch: 1, phone: "+91 98110 22003", speciality: "Aesthetic Medicine", qualification: "MBBS, Dip. Aesthetic Medicine", experience: 7, fee: 1500, timings: "10:00 – 16:00", workingDays: "Wed – Sun", procedures: ["PR-07", "PR-08", "PR-10", "PR-16"] },
  { name: "Simran Kaur", role: "therapist", branch: 1, phone: "+91 98110 22004", speciality: "Laser Therapist", experience: 5, procedures: ["PR-13", "PR-14", "PR-15"] },
  { name: "Aman Gupta", role: "therapist", branch: 1, phone: "+91 98110 22005", speciality: "Hair Therapist", experience: 4, procedures: ["PR-03", "PR-04", "PR-06"] },
  { name: "Divya Malhotra", role: "counsellor", branch: 1, phone: "+91 98110 22006", speciality: "Patient Counsellor", experience: 6 },
  { name: "Sunil Yadav", role: "pharmacist", branch: 1, phone: "+91 98110 22007", qualification: "D.Pharm", experience: 10 },
  { name: "Priya Nair", role: "manager", branch: 1, phone: "+91 98110 22008", experience: 8 },
  { name: "Tanya Arora", role: "receptionist", branch: 1, phone: "+91 98110 22009", experience: 3 },
  // Bengaluru
  { name: "Dr. Lakshmi Menon", role: "doctor", branch: 2, phone: "+91 98450 33001", speciality: "Pediatric & Clinical Dermatology", qualification: "MBBS, MD, DNB", experience: 13, fee: 1200, timings: "09:30 – 17:30", workingDays: "Mon – Sat", procedures: ["PR-01", "PR-11", "PR-12", "PR-15"] },
  { name: "Dr. Nikhil Reddy", role: "doctor", branch: 2, phone: "+91 98450 33002", speciality: "Trichology", qualification: "MBBS, DDVL", experience: 9, fee: 1000, timings: "11:00 – 19:00", workingDays: "Mon – Sat", procedures: ["PR-02", "PR-03", "PR-04", "PR-06", "PR-05"] },
  { name: "Dr. Farah Siddiqui", role: "doctor", branch: 2, phone: "+91 98450 33003", speciality: "Aesthetic Dermatology", qualification: "MBBS, MD (DVL)", experience: 10, fee: 1500, timings: "10:00 – 18:00", workingDays: "Tue – Sun", procedures: ["PR-07", "PR-08", "PR-09", "PR-10", "PR-16"] },
  { name: "Deepa Krishnan", role: "therapist", branch: 2, phone: "+91 98450 33004", speciality: "Skin & Laser Therapist", experience: 7, procedures: ["PR-09", "PR-13", "PR-14", "PR-11"] },
  { name: "Vivek Shenoy", role: "therapist", branch: 2, phone: "+91 98450 33005", speciality: "Hair Therapist", experience: 3, procedures: ["PR-03", "PR-04", "PR-06"] },
  { name: "Ananya Hegde", role: "counsellor", branch: 2, phone: "+91 98450 33006", speciality: "Patient Counsellor & Nutritionist", experience: 4, procedures: ["PR-17"] },
  { name: "Mohan Das", role: "pharmacist", branch: 2, phone: "+91 98450 33007", qualification: "B.Pharm", experience: 8 },
  { name: "Karthik Rao", role: "manager", branch: 2, phone: "+91 98450 33008", experience: 11 },
  { name: "Ritika Jain", role: "receptionist", branch: 2, phone: "+91 98450 33009", experience: 2 },
  // Group level
  { name: "Vikram Malhotra", role: "super_admin", branch: 0, phone: "+91 98200 10000", experience: 18 },
  { name: "Nisha Agarwal", role: "admin", branch: 0, phone: "+91 98200 10001", experience: 9 },
  { name: "Sneha Kulkarni", role: "manager", branch: 3, phone: "+91 98220 44001", experience: 6 },
]

export const staff: Staff[] = staffSeeds.map((s, i) => {
  const { branch, timings = "10:00 – 19:00", workingDays = "Mon – Sat", ...rest } = s
  const [start, end] = timings.split(" – ")
  const [from, to] = workingDays.split(" – ").map((d) => DAYS.indexOf(d))
  const handle = s.name.replace(/^Dr\.\s*/, "").toLowerCase().replace(/\s+/g, ".")
  return {
    ...rest,
    id: `ST-${String(i + 1).padStart(3, "0")}`,
    branchId: branches[branch].id,
    // Every other doctor also takes video visits, and some are online only on Saturdays.
    hours: weekOf({ start, end, ...(s.role === "doctor" && i % 2 === 0 && { mode: "both" as const }) }, from, to).map((h, day) => (h && s.role === "doctor" && i % 5 === 1 && day === 5 ? { ...h, mode: "video" as const } : h)),
    email: `${handle}@skinfinityderma.in`,
    joinedOn: `20${String(18 + (i % 7)).padStart(2, "0")}-${String((i % 12) + 1).padStart(2, "0")}-${String((i % 27) + 1).padStart(2, "0")}`,
    status: i === 14 ? "On Leave" : "Active",
    rating: Math.round((4.2 + ((i * 37) % 8) / 10) * 10) / 10,
  }
})

const inventorySeeds: Omit<InventoryItem, "id" | "branchId" | "stock" | "price" | "batches">[] = [
  { name: "Botulinum Toxin 100U", sku: "INJ-BTX-100", category: "Injectable", unit: "vial", reorderLevel: 6, unitCost: 9800, expiry: "2027-03-31", supplier: "Allergan India" },
  { name: "HA Filler 1ml", sku: "INJ-HAF-1", category: "Injectable", unit: "syringe", reorderLevel: 8, unitCost: 11500, expiry: "2027-06-30", supplier: "Galderma" },
  { name: "PDO Threads (pack of 10)", sku: "THR-PDO-10", category: "Injectable", unit: "pack", reorderLevel: 5, unitCost: 4200, expiry: "2028-01-31", supplier: "Aptos" },
  { name: "PRP Kit", sku: "KIT-PRP", category: "Hair Care", unit: "kit", reorderLevel: 15, unitCost: 1100, expiry: "2027-02-28", supplier: "RegenLab" },
  { name: "GFC Kit", sku: "KIT-GFC", category: "Hair Care", unit: "kit", reorderLevel: 12, unitCost: 2400, expiry: "2027-04-30", supplier: "Hairmed" },
  { name: "Sterile Gloves", sku: "DSP-GLV", category: "Disposable", unit: "pair", reorderLevel: 200, unitCost: 18, expiry: "2028-12-31", supplier: "Medline" },
  { name: "FUE Punch Set", sku: "DSP-FUE", category: "Disposable", unit: "set", reorderLevel: 4, unitCost: 3500, expiry: "2028-05-31", supplier: "Ertip" },
  { name: "Meso Cocktail – Hair", sku: "INJ-MESO-H", category: "Injectable", unit: "vial", reorderLevel: 10, unitCost: 900, expiry: "2026-11-15", supplier: "Revitacare" },
  { name: "HydraFacial Tip & Serum Kit", sku: "KIT-HYD", category: "Topical", unit: "kit", reorderLevel: 10, unitCost: 1400, expiry: "2027-08-31", supplier: "HydraFacial" },
  { name: "Glycolic Peel 35%", sku: "TOP-GLY-35", category: "Topical", unit: "bottle", reorderLevel: 4, unitCost: 2600, expiry: "2026-12-31", supplier: "Dermaceutic" },
  { name: "Microneedling Cartridge", sku: "DSP-MNC", category: "Disposable", unit: "cartridge", reorderLevel: 20, unitCost: 450, expiry: "2028-02-28", supplier: "Dermapen" },
  { name: "Laser Cooling Gel 5L", sku: "LAS-GEL-5L", category: "Laser Consumable", unit: "can", reorderLevel: 3, unitCost: 1800, expiry: "2027-10-31", supplier: "Lumenis" },
  { name: "Glutathione IV 600mg", sku: "INJ-GLU-600", category: "Injectable", unit: "ampoule", reorderLevel: 12, unitCost: 1600, expiry: "2027-01-31", supplier: "Sun Pharma" },
  { name: "Carbon Lotion", sku: "LAS-CRB", category: "Laser Consumable", unit: "tube", reorderLevel: 5, unitCost: 1200, expiry: "2027-05-31", supplier: "Lutronic" },
  { name: "Sunscreen SPF 50 (Retail)", sku: "RTL-SPF50", category: "Retail", unit: "tube", reorderLevel: 25, unitCost: 650, expiry: "2027-09-30", supplier: "La Roche-Posay" },
  { name: "Minoxidil 5% (Retail)", sku: "RTL-MNX5", category: "Retail", unit: "bottle", reorderLevel: 20, unitCost: 540, expiry: "2027-07-31", supplier: "Dr. Reddy's" },
  { name: "Adapalene 0.1% Gel", sku: "MED-ADP-01", category: "Medicine", unit: "tube", reorderLevel: 15, unitCost: 180, expiry: "2027-06-30", supplier: "Galderma" },
  { name: "Doxycycline 100mg", sku: "MED-DOX-100", category: "Medicine", unit: "strip", reorderLevel: 30, unitCost: 45, expiry: "2027-02-28", supplier: "Sun Pharma" },
  { name: "Biotin 10mg", sku: "MED-BIO-10", category: "Medicine", unit: "strip", reorderLevel: 25, unitCost: 95, expiry: "2026-12-31", supplier: "Sun Pharma" },
  { name: "Ceramide Moisturiser", sku: "MED-CER-M", category: "Medicine", unit: "tube", reorderLevel: 15, unitCost: 320, expiry: "2027-11-30", supplier: "La Roche-Posay" },
  { name: "Ketoconazole 2% Shampoo", sku: "MED-KTZ-2", category: "Medicine", unit: "bottle", reorderLevel: 20, unitCost: 210, expiry: "2027-04-30", supplier: "Dr. Reddy's" },
  { name: "Vitamin D3 60K", sku: "MED-VD3-60", category: "Medicine", unit: "strip", reorderLevel: 40, unitCost: 55, expiry: "2027-08-31", supplier: "Sun Pharma" },
  { name: "Dermatoscope", sku: "EQP-DSC", category: "Equipment", unit: "piece", reorderLevel: 0, unitCost: 42000, expiry: "", supplier: "Heine" },
  { name: "Derma Pen", sku: "EQP-DPN", category: "Equipment", unit: "piece", reorderLevel: 0, unitCost: 28000, expiry: "", supplier: "Dermapen" },
  { name: "PRP Centrifuge", sku: "EQP-CTF", category: "Equipment", unit: "piece", reorderLevel: 0, unitCost: 65000, expiry: "", supplier: "RegenLab" },
]

export const inventory: InventoryItem[] = branches.slice(0, 3).flatMap((b, bi) =>
  inventorySeeds.map((item, ii) => {
    const base = item.reorderLevel * 3
    const swing = ((ii * 7 + bi * 11) % 10) - 3 // a few items dip below reorder level
    const stock = item.category === "Equipment" ? 1 + ((ii + bi) % 2) : Math.max(0, Math.round(base + (swing * item.reorderLevel) / 2.2) - (ii % 5 === 0 ? base : 0))
    const sold = ["Medicine", "Retail", "Topical", "Hair Care"].includes(item.category)
    return withBatches(
      { ...item, id: `IN-${String(ii + 1).padStart(2, "0")}`, branchId: b.id, stock, price: sold ? Math.round((item.unitCost * 1.4) / 10) * 10 : 0, ...(sold && { gst: item.category === "Medicine" ? 5 : 18 }), batches: [] },
      [
        { no: `B${2600 + ii * 7 + bi}`, expiry: item.expiry, qty: stock, cost: item.unitCost },
        // A few old batches still on the shelf.
        ...(["MED-BIO-10", "INJ-MESO-H"].includes(item.sku) ? [{ no: `B${2100 + ii + bi}`, expiry: "2026-09-30", qty: 4 + bi, cost: item.unitCost }] : []),
      ]
    )
  })
)

export const templates: MessageTemplate[] = [
  { id: "TP-01", name: "appointment_confirmation", category: "Utility", trigger: "Appointment booked", body: "Hi {{1}}, your appointment for {{2}} with {{3}} is confirmed on {{4}} at {{5}}, {{6}} branch. Reply 1 to reschedule.", status: "Approved", language: "English", enabled: true, sent: 4820, delivered: 4766, read: 4310 },
  { id: "TP-02", name: "appointment_reminder_24h", category: "Utility", trigger: "24 hours before appointment", body: "Reminder: {{1}}, you have an appointment tomorrow at {{2}} with {{3}}. Please arrive 10 minutes early.", status: "Approved", language: "English", enabled: true, sent: 4512, delivered: 4470, read: 3988 },
  { id: "TP-03", name: "appointment_cancellation", category: "Utility", trigger: "Appointment cancelled", body: "Hi {{1}}, your appointment on {{2}} has been cancelled. Book again anytime: {{3}}", status: "Approved", language: "English", enabled: true, sent: 612, delivered: 604, read: 520 },
  { id: "TP-04", name: "diet_chart_shared", category: "Utility", trigger: "Diet chart issued after visit", body: "Hi {{1}}, Dr. {{2}} has shared your personalised diet chart. View it here: {{3}}", status: "Approved", language: "English", enabled: true, sent: 1380, delivered: 1371, read: 1202 },
  { id: "TP-05", name: "invoice_with_loyalty", category: "Utility", trigger: "Bill generated", body: "Thank you {{1}}! Invoice {{2}} for ₹{{3}}: {{4}}. You earned {{5}} loyalty points. Balance: {{6}} points.", status: "Approved", language: "English", enabled: true, sent: 3904, delivered: 3871, read: 3420 },
  { id: "TP-06", name: "payment_reminder", category: "Utility", trigger: "Pending balance > 3 days", body: "Hi {{1}}, a balance of ₹{{2}} is pending against invoice {{3}}. Pay securely: {{4}}", status: "Approved", language: "English", enabled: true, sent: 842, delivered: 829, read: 688 },
  { id: "TP-07", name: "review_request", category: "Marketing", trigger: "2 hours after visit completed", body: "Hi {{1}}, how was your visit with {{2}} today? Rate us in 10 seconds: {{3}}", status: "Approved", language: "English", enabled: true, sent: 2950, delivered: 2911, read: 2304 },
  { id: "TP-08", name: "package_balance_update", category: "Utility", trigger: "Package session deducted", body: "Hi {{1}}, 1 session of {{2}} was used today. Sessions remaining: {{3}} of {{4}}.", status: "Approved", language: "English", enabled: true, sent: 1766, delivered: 1750, read: 1540 },
  { id: "TP-09", name: "portal_login_otp", category: "Authentication", trigger: "Patient portal login", body: "{{1}} is your Skinfinity Derma login code. It expires in 5 minutes. Do not share it.", status: "Approved", language: "English", enabled: true, sent: 5210, delivered: 5198, read: 5011 },
  { id: "TP-10", name: "diwali_offer_2026", category: "Marketing", trigger: "Manual campaign", body: "Glow this Diwali ✨ Flat 20% off on HydraFacial & Laser packages till 31 Oct. Book: {{1}}", status: "Pending", language: "English", enabled: false, sent: 0, delivered: 0, read: 0 },
  { id: "TP-11", name: "appointment_confirmation_hi", category: "Utility", trigger: "Appointment booked (Hindi)", body: "नमस्ते {{1}}, {{2}} के लिए आपकी अपॉइंटमेंट {{4}} को {{5}} बजे कन्फर्म है।", status: "Rejected", language: "Hindi", enabled: false, sent: 0, delivered: 0, read: 0 },
]
