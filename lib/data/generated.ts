// Transactional dummy data, generated deterministically from the master data.
import type {
  Appointment,
  AppNotification,
  Attendance,
  AuditLog,
  ClinicalNote,
  ClinicalPhoto,
  Consent,
  ConsumableUsage,
  DietChart,
  Feedback,
  Invoice,
  InvoiceItem,
  LoyaltyTxn,
  MessageLog,
  Patient,
  PatientPackage,
  PaymentMode,
  Prescription,
} from "@/lib/types"
import { branches, procedures, rooms, staff, templates } from "./master"
import { addDays, addMinutes, createRng, pad, TODAY, toMinutes } from "./seed"

/** The fixed "current time" on TODAY used to derive live appointment status. */
export const NOW_TIME = "12:30"

const rng = createRng(20260924)

const FEMALE = ["Ananya", "Priya", "Kavya", "Isha", "Riya", "Sneha", "Pooja", "Aditi", "Neha", "Tanvi", "Meghna", "Shruti", "Diya", "Aarohi", "Nandini", "Sakshi", "Zoya", "Fatima", "Simran", "Rhea", "Mira", "Anjali", "Bhavna", "Ishita", "Kriti"]
const MALE = ["Rahul", "Arjun", "Rohan", "Karan", "Aditya", "Vivek", "Siddharth", "Nikhil", "Aman", "Kunal", "Varun", "Yash", "Harsh", "Imran", "Kabir", "Dev", "Pranav", "Akash", "Sahil", "Manish"]
const LAST = ["Sharma", "Patel", "Iyer", "Reddy", "Nair", "Gupta", "Mehta", "Kapoor", "Singh", "Shah", "Desai", "Joshi", "Rao", "Kulkarni", "Banerjee", "Chopra", "Malhotra", "Menon", "Pillai", "Agarwal", "Bhat", "Khan", "Fernandes", "Saxena", "Verma"]
const CITY_BY_BRANCH = [["Mumbai", "Thane", "Navi Mumbai"], ["New Delhi", "Gurugram", "Noida"], ["Bengaluru", "Whitefield", "Electronic City"]]
const SOURCES: Patient["source"][] = ["Walk-in", "Online Link", "QR Code", "Referral", "Instagram", "Google", "Migrated"]
const BLOOD = ["A+", "B+", "O+", "AB+", "A-", "B-", "O-"]
const TAGS = ["VIP", "Package holder", "Hair", "Aesthetic", "Laser", "Sensitive skin", "Corporate", "First visit"]
const ALLERGIES = [...Array(36).fill("None known"), "Penicillin", "Lidocaine (mild)", "Latex", "Sulfa drugs"]

const ACTIVE_BRANCHES = branches.slice(0, 3)

// ---------------------------------------------------------------------------
// Patients
// ---------------------------------------------------------------------------
const PATIENT_COUNT = 900

export const patients: Patient[] = Array.from({ length: PATIENT_COUNT }, (_, i) => {
  const first = i === 0
  const gender: Patient["gender"] = first ? "Female" : rng.chance(0.64) ? "Female" : rng.chance(0.97) ? "Male" : "Other"
  const firstName = first ? "Ananya" : rng.pick(gender === "Male" ? MALE : FEMALE)
  const lastName = first ? "Sharma" : rng.pick(LAST)
  const branchIndex = first ? 0 : i % 3
  const age = first ? 29 : rng.int(18, 62)
  const registeredOn = first ? "2024-03-18" : addDays(TODAY, -(rng.chance(0.07) ? rng.int(0, 29) : rng.int(30, 1400)))
  const name = `${firstName} ${lastName}`
  return {
    id: `P-${pad(i + 1)}`,
    uhid: `SFD${ACTIVE_BRANCHES[branchIndex].code}${pad(10421 + i * 7, 6)}`,
    name,
    gender,
    age,
    dob: `${2026 - age}-${pad(rng.int(1, 12), 2)}-${pad(rng.int(1, 28), 2)}`,
    phone: first ? "+91 98765 43210" : `+91 9${rng.int(1000, 9999)} ${rng.int(10000, 99999)}`,
    email: `${firstName}.${lastName}${first ? "" : rng.int(1, 99)}@${rng.pick(["gmail.com", "outlook.com", "yahoo.in"])}`.toLowerCase(),
    branchId: ACTIVE_BRANCHES[branchIndex].id,
    city: first ? "Mumbai" : rng.pick(CITY_BY_BRANCH[branchIndex]),
    bloodGroup: rng.pick(BLOOD),
    registeredOn,
    lastVisit: registeredOn,
    source: first ? "Online Link" : rng.pick(SOURCES),
    tags: first ? ["VIP", "Package holder", "Laser"] : rng.sample(TAGS, rng.int(0, 2)),
    allergies: first ? "Lidocaine (mild)" : rng.pick(ALLERGIES),
    loyaltyPoints: 0,
    pendingDue: 0,
    totalSpent: 0,
    visits: 0,
    status: rng.chance(0.93) ? "Active" : "Inactive",
  }
})

// ---------------------------------------------------------------------------
// Appointments: rooms are filled sequentially per day so no two patients are
// ever booked into the same room at the same time.
// ---------------------------------------------------------------------------
const doctorsIn = (branchId: string) => staff.filter((s) => s.branchId === branchId && s.role === "doctor")
const therapistsIn = (branchId: string) => staff.filter((s) => s.branchId === branchId && s.role === "therapist")

function statusFor(date: string, start: string, end: string): Appointment["status"] {
  if (date < TODAY) {
    const r = rng.next()
    return r < 0.84 ? "Completed" : r < 0.92 ? "No Show" : "Cancelled"
  }
  if (date > TODAY) return rng.chance(0.55) ? "Confirmed" : rng.chance(0.08) ? "Cancelled" : "Booked"
  const now = toMinutes(NOW_TIME)
  if (toMinutes(end) <= now) return rng.chance(0.92) ? "Completed" : "No Show"
  if (toMinutes(start) <= now) return "In Session"
  if (toMinutes(start) - now <= 30) return rng.chance(0.5) ? "Waiting" : "Arrived"
  if (toMinutes(start) - now <= 75) return rng.chance(0.4) ? "Arrived" : "Confirmed"
  return rng.chance(0.6) ? "Confirmed" : "Booked"
}

const appointmentList: Appointment[] = []
let apptSeq = 1

for (let offset = -45; offset <= 14; offset++) {
  const date = addDays(TODAY, offset)
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay()
  for (const branch of ACTIVE_BRANCHES) {
    const docs = doctorsIn(branch.id)
    const ther = therapistsIn(branch.id)
    const branchPatients = patients.filter((p) => p.branchId === branch.id && p.id !== "P-0001")
    const density = offset === 0 ? 0.9 : weekday === 0 ? 0.3 : offset > 0 ? 0.55 - offset * 0.025 : 0.7
    // Track who is busy so a doctor or therapist is never double-booked.
    const busy = new Map<string, [number, number][]>()
    const isFree = (id: string, s: number, e: number) => !(busy.get(id) ?? []).some(([bs, be]) => s < be && e > bs)
    const reserve = (id: string, s: number, e: number) => busy.set(id, [...(busy.get(id) ?? []), [s, e]])
    for (const room of rooms.filter((r) => r.branchId === branch.id)) {
      if (room.type === "Hair Transplant" && (offset === 0 ? false : !rng.chance(0.12))) continue
      const roomProcs = procedures.filter((p) => p.active && p.roomType === room.type)
      let time = room.type === "Consultation" ? "10:00" : "10:30"
      while (toMinutes(time) < toMinutes("19:00")) {
        const proc = rng.pick(roomProcs)
        const end = addMinutes(time, proc.duration)
        if (toMinutes(end) > toMinutes("19:30")) break
        const s = toMinutes(time)
        const e = toMinutes(end)
        // Consult 1 in Mumbai belongs to Dr. Meera Kapoor (the demo doctor).
        const pinned = branch.id === "BR-MUM" && room.name === "Consult 1"
        const capable = pinned ? [docs[0]] : docs.filter((d) => d.procedures?.includes(proc.id))
        const freeDocs = (capable.length ? capable : docs).filter((d) => isFree(d.id, s, e))
        const needsTherapist = room.type !== "Consultation" && room.type !== "OT"
        const freeTher = ther.filter((t) => isFree(t.id, s, e))
        if (rng.chance(density) && freeDocs.length && (!needsTherapist || freeTher.length)) {
          const doctor = rng.pick(freeDocs)
          const therapist = needsTherapist ? rng.pick(freeTher) : undefined
          // Doctors only supervise the first part of therapist-led sessions.
          reserve(doctor.id, s, therapist ? Math.min(e, s + 20) : e)
          if (therapist) reserve(therapist.id, s, e)
          const status = statusFor(date, time, end)
          appointmentList.push({
            id: `AP-${pad(apptSeq++, 5)}`,
            patientId: rng.pick(branchPatients).id,
            doctorId: doctor.id,
            therapistId: therapist?.id,
            procedureId: proc.id,
            branchId: branch.id,
            roomId: room.id,
            date,
            start: time,
            end,
            status,
            type: proc.roomType === "Consultation" ? (rng.chance(0.3) ? "Follow-up" : "Consultation") : "Procedure",
            source: rng.pick(["Online", "Walk-in", "Phone", "WhatsApp", "Online"] as const),
            arrivedAt: ["Arrived", "Waiting", "In Session", "Completed"].includes(status) ? addMinutes(time, -rng.int(3, 18)) : undefined,
          })
        }
        time = addMinutes(end, rng.pick([0, 10, 15, 30]))
      }
    }
  }
}

// Give the demo patient a believable personal history and an upcoming visit.
const demoPatientId = patients[0].id
const mumbai = appointmentList.filter((a) => a.branchId === "BR-MUM")
const demoPicks = [
  ...([[-41, "PR-01"], [-38, "PR-13"], [-31, "PR-09"], [-24, "PR-13"], [-17, "PR-11"], [-10, "PR-13"], [-6, "PR-17"], [-3, "PR-01"]] as const).flatMap(([offset, procId]) =>
    mumbai
      .filter((a) => a.status === "Completed" && a.procedureId === procId && a.date >= addDays(TODAY, offset) && a.date < addDays(TODAY, offset + 3))
      .slice(0, 1)
  ),
  ...mumbai.filter((a) => a.date === TODAY && a.doctorId === "ST-001" && a.status === "Confirmed").slice(0, 1),
  ...mumbai.filter((a) => a.date > TODAY && a.procedureId === "PR-13" && a.status !== "Cancelled").slice(0, 1),
  ...mumbai.filter((a) => a.date > addDays(TODAY, 5) && a.procedureId === "PR-09" && a.status !== "Cancelled").slice(0, 1),
]
for (const a of demoPicks) a.patientId = demoPatientId

export const appointments: Appointment[] = appointmentList

// ---------------------------------------------------------------------------
// Packages
// ---------------------------------------------------------------------------
const PACKAGE_PROCS = ["PR-03", "PR-04", "PR-09", "PR-11", "PR-13", "PR-14", "PR-15", "PR-06"]

export const packages: PatientPackage[] = [
  { id: "PK-0001", patientId: demoPatientId, branchId: "BR-MUM", name: "Laser Hair Reduction – Full Face × 8", procedureId: "PR-13", totalSessions: 8, usedSessions: 5, purchasedOn: "2026-04-02", validTill: "2027-04-01", amount: 24000 },
  { id: "PK-0002", patientId: demoPatientId, branchId: "BR-MUM", name: "HydraFacial Glow × 6", procedureId: "PR-09", totalSessions: 6, usedSessions: 2, purchasedOn: "2026-08-10", validTill: "2027-02-09", amount: 27000 },
  ...Array.from({ length: 64 }, (_, i) => {
    const patient = patients[rng.int(1, PATIENT_COUNT - 1)]
    const procId = rng.pick(PACKAGE_PROCS)
    const proc = procedures.find((p) => p.id === procId)!
    const total = rng.pick([4, 6, 6, 8, 10])
    const purchasedOn = addDays(TODAY, -rng.int(10, 300))
    return {
      id: `PK-${pad(i + 3)}`,
      patientId: patient.id,
      branchId: patient.branchId,
      name: `${proc.name} × ${total}`,
      procedureId: proc.id,
      totalSessions: total,
      usedSessions: rng.int(0, total),
      purchasedOn,
      validTill: addDays(purchasedOn, 365),
      amount: Math.round((proc.price * total * 0.8) / 100) * 100,
    }
  }),
]

// ---------------------------------------------------------------------------
// Invoices (one per completed appointment) and loyalty ledger
// ---------------------------------------------------------------------------
const PRODUCTS = [
  { description: "Sunscreen SPF 50", rate: 1250 },
  { description: "Minoxidil 5% Solution", rate: 950 },
  { description: "Vitamin C Serum", rate: 1800 },
  { description: "Biotin Supplements (60 tabs)", rate: 700 },
]

const invoiceList: Invoice[] = []
const loyaltyList: LoyaltyTxn[] = []
const loyaltyBalance = new Map<string, number>()
let invSeq = 1

const completed = appointments
  .filter((a) => a.status === "Completed")
  .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))

for (const appt of completed) {
  const proc = procedures.find((p) => p.id === appt.procedureId)!
  const doctor = staff.find((s) => s.id === appt.doctorId)!
  const usesPackage =
    proc.roomType !== "Consultation" &&
    packages.some((p) => p.patientId === appt.patientId && p.procedureId === proc.id)
  const items: InvoiceItem[] = [
    proc.roomType === "Consultation"
      ? { description: proc.name, category: "Consultation", qty: 1, rate: doctor.fee ?? proc.price, gst: 18 }
      : { description: proc.name, category: proc.category, qty: 1, rate: usesPackage ? 0 : proc.price, gst: 18 },
  ]
  if (rng.chance(0.22)) {
    const product = rng.pick(PRODUCTS)
    items.push({ ...product, category: "Product", qty: rng.int(1, 2), gst: 18 })
  }
  const subtotal = items.reduce((sum, it) => sum + it.qty * it.rate, 0)
  const discount = subtotal > 5000 && rng.chance(0.25) ? Math.round(subtotal * 0.1) : 0
  const gstAmount = Math.round((subtotal - discount) * 0.18)
  const balance = loyaltyBalance.get(appt.patientId) ?? 0
  const loyaltyRedeemed = balance >= 300 && subtotal > 2000 && rng.chance(0.35) ? Math.min(balance, 500) : 0
  const total = subtotal - discount + gstAmount - loyaltyRedeemed
  const statusRoll = appt.date === TODAY ? rng.next() * 0.8 : rng.next()
  const status: Invoice["status"] = total === 0 ? "Paid" : statusRoll < 0.86 ? "Paid" : statusRoll < 0.94 ? "Partial" : "Pending"
  const paid = status === "Paid" ? total : status === "Partial" ? Math.round(total * 0.5) : 0
  const mode: PaymentMode = usesPackage && total === 0 ? "Package" : rng.pick(["UPI", "UPI", "Card", "Card", "Cash"] as const)
  const number = `INV/${branches.find((b) => b.id === appt.branchId)!.code}/26-27/${pad(invSeq, 5)}`
  invoiceList.push({
    id: `IV-${pad(invSeq++, 5)}`,
    number,
    appointmentId: appt.id,
    patientId: appt.patientId,
    branchId: appt.branchId,
    doctorId: appt.doctorId,
    date: appt.date,
    items,
    subtotal,
    gstAmount,
    discount,
    loyaltyRedeemed,
    total,
    paid,
    mode,
    status,
    category: items[0].category,
  })

  let running = balance
  if (loyaltyRedeemed) {
    running -= loyaltyRedeemed
    loyaltyList.push({ id: `LY-${pad(loyaltyList.length + 1, 5)}`, patientId: appt.patientId, date: appt.date, type: "Redeemed", points: -loyaltyRedeemed, reference: number, balance: running })
  }
  const earned = Math.floor(paid / 100)
  if (earned > 0) {
    running += earned
    loyaltyList.push({ id: `LY-${pad(loyaltyList.length + 1, 5)}`, patientId: appt.patientId, date: appt.date, type: "Earned", points: earned, reference: number, balance: running })
  }
  loyaltyBalance.set(appt.patientId, running)
}

// Welcome bonus for the demo patient's birthday month.
{
  const bal = (loyaltyBalance.get(demoPatientId) ?? 0) + 250
  loyaltyList.push({ id: `LY-${pad(loyaltyList.length + 1, 5)}`, patientId: demoPatientId, date: "2026-10-01", type: "Bonus", points: 250, reference: "Birthday bonus", balance: bal })
  loyaltyBalance.set(demoPatientId, bal)
}

// Leave one partly paid bill on the demo patient to show payment reminders.
{
  const latest = [...invoiceList].reverse().find((i) => i.patientId === demoPatientId && i.total > 0)
  if (latest) {
    latest.status = "Partial"
    latest.paid = Math.round(latest.total * 0.6)
  }
}

export const invoices: Invoice[] = invoiceList
export const loyaltyLedger: LoyaltyTxn[] = loyaltyList.sort((a, b) => a.date.localeCompare(b.date))

// Roll invoices and visits up onto the patient profile.
for (const p of patients) {
  const own = invoices.filter((i) => i.patientId === p.id)
  p.totalSpent = own.reduce((s, i) => s + i.paid, 0)
  p.pendingDue = own.reduce((s, i) => s + (i.total - i.paid), 0)
  p.loyaltyPoints = loyaltyBalance.get(p.id) ?? 0
  const visits = appointments.filter((a) => a.patientId === p.id && a.status === "Completed")
  p.visits = visits.length
  p.lastVisit = visits.reduce((d, a) => (a.date > d ? a.date : d), p.registeredOn)
}

// ---------------------------------------------------------------------------
// Clinical records
// ---------------------------------------------------------------------------
const NOTE_TEXT: Record<string, string[]> = {
  Hair: [
    "Diffuse thinning over vertex, Norwood III. Trichoscopy: miniaturisation >20%. Continue PRP monthly, Minoxidil 5% BD.",
    "Session completed without complications. Mild scalp tenderness, advised cold compress. Next session in 4 weeks.",
    "Hair density improved compared to baseline photos. Patient satisfied. Reviewed diet and iron levels.",
  ],
  Aesthetic: [
    "Dynamic forehead lines. 20U administered across 5 points. Advised no lying down for 4 hours.",
    "Lip volume enhancement 1ml HA. Mild swelling expected 48 hrs. Review in 2 weeks for touch-up.",
    "Post-procedure review: symmetric result, no nodules. Patient happy with outcome.",
  ],
  Skin: [
    "Grade II acne vulgaris with PIH. Started on topical adapalene 0.1% HS, sunscreen mandatory.",
    "Peel tolerated well. Mild erythema. Avoid actives for 5 days. Moisturise frequently.",
    "Significant reduction in active lesions. Taper oral doxycycline. Continue topicals.",
  ],
  Laser: [
    "Fitzpatrick IV. Diode 808nm, fluence 22 J/cm², 30ms. Perifollicular oedema noted — good endpoint.",
    "Session completed. ~60% reduction in hair density reported. Increase fluence next session.",
    "Q-switch toning, 1064nm, 2.5 J/cm². Mild erythema, settled before discharge.",
  ],
  Wellness: [
    "IV glutathione 600mg administered over 30 mins. Vitals stable throughout.",
    "Nutrition counselling: increase protein to 1.2g/kg, add omega-3, reduce refined sugar.",
  ],
}

const notesList: ClinicalNote[] = []
const rxList: Prescription[] = []
const consentList: Consent[] = []
const photoList: ClinicalPhoto[] = []

const MEDS = [
  { name: "Adapalene 0.1% Gel", dosage: "Pea-sized", frequency: "Once at night", duration: "8 weeks" },
  { name: "Minoxidil 5% Solution", dosage: "1 ml", frequency: "Twice daily", duration: "6 months" },
  { name: "Doxycycline 100mg", dosage: "1 tab", frequency: "Once daily after food", duration: "4 weeks" },
  { name: "Biotin 10mg", dosage: "1 tab", frequency: "Once daily", duration: "3 months" },
  { name: "Broad-spectrum Sunscreen SPF 50", dosage: "Liberal", frequency: "Every 3 hours", duration: "Ongoing" },
  { name: "Ceramide Moisturiser", dosage: "Thin layer", frequency: "Twice daily", duration: "Ongoing" },
  { name: "Ketoconazole 2% Shampoo", dosage: "Lather 5 min", frequency: "Twice a week", duration: "4 weeks" },
  { name: "Vitamin D3 60K", dosage: "1 sachet", frequency: "Once weekly", duration: "8 weeks" },
]
const DIAGNOSES = ["Androgenetic alopecia", "Acne vulgaris with PIH", "Melasma", "Telogen effluvium", "Seborrhoeic dermatitis", "Hirsutism", "Photoageing", "Post-inflammatory hyperpigmentation"]
const AREAS: Record<string, string> = { Hair: "Scalp – vertex", Aesthetic: "Face – frontal", Skin: "Face – cheeks", Laser: "Face – lower", Wellness: "Face – frontal" }

for (const p of patients) {
  const visits = completed.filter((a) => a.patientId === p.id).slice(-6)
  visits.forEach((a, idx) => {
    const proc = procedures.find((x) => x.id === a.procedureId)!
    const author = a.therapistId && rng.chance(0.4) ? a.therapistId : a.doctorId
    notesList.push({
      id: `NT-${pad(notesList.length + 1, 5)}`,
      patientId: p.id,
      authorId: author,
      date: a.date,
      time: a.end,
      type: proc.roomType === "Consultation" ? "Consultation" : proc.id === "PR-17" ? "Counselling" : "Session",
      title: proc.name,
      text: rng.pick(NOTE_TEXT[proc.category]),
    })
    if (proc.roomType === "Consultation" && (idx % 2 === 0 || p.id === demoPatientId)) {
      rxList.push({
        id: `RX-${pad(rxList.length + 1, 5)}`,
        patientId: p.id,
        doctorId: a.doctorId,
        date: a.date,
        diagnosis: proc.category === "Hair" ? rng.pick(DIAGNOSES.slice(0, 4)) : rng.pick(DIAGNOSES),
        medicines: rng.sample(MEDS, rng.int(2, 4)),
        advice: rng.pick(["Avoid direct sun exposure 11am–3pm.", "Review after 4 weeks with photos.", "Maintain hydration, 3L water daily.", "Stop medication and call if irritation persists."]),
      })
    }
    if (proc.roomType !== "Consultation" && !consentList.some((c) => c.patientId === p.id && c.procedureId === proc.id)) {
      consentList.push({
        id: `CN-${pad(consentList.length + 1, 5)}`,
        patientId: p.id,
        procedureId: proc.id,
        date: a.date,
        status: "Signed",
        signedVia: rng.pick(["Tablet", "Tablet", "Online Link", "Paper Upload"] as const),
        witness: staff.find((s) => s.branchId === a.branchId && s.role === "counsellor")?.name ?? "Front desk",
      })
      if (rng.chance(0.7) || p.id === demoPatientId) {
        const hue = rng.int(10, 40)
        photoList.push(
          { id: `PH-${pad(photoList.length + 1, 5)}`, patientId: p.id, procedureId: proc.id, date: a.date, label: "Before", area: AREAS[proc.category], hue },
          { id: `PH-${pad(photoList.length + 2, 5)}`, patientId: p.id, procedureId: proc.id, date: addDays(a.date, 1), label: "After", area: AREAS[proc.category], hue: hue + 8 }
        )
      }
    }
  })
  const upcoming = appointments.find((a) => a.patientId === p.id && a.date >= TODAY && a.type === "Procedure")
  if (upcoming && !consentList.some((c) => c.patientId === p.id && c.procedureId === upcoming.procedureId)) {
    consentList.push({ id: `CN-${pad(consentList.length + 1, 5)}`, patientId: p.id, procedureId: upcoming.procedureId, date: upcoming.date, status: "Pending", signedVia: "Online Link", witness: "—" })
  }
}

export const notes = notesList
export const prescriptions = rxList
export const consents = consentList
export const photos = photoList

export const dietCharts: DietChart[] = patients
  .filter((_, i) => i === 0 || i % 5 === 0)
  .map((p, i) => ({
    id: `DC-${pad(i + 1)}`,
    patientId: p.id,
    doctorId: i === 0 ? "ST-001" : rng.pick(staff.filter((s) => s.role === "doctor" && s.branchId === p.branchId)).id,
    date: i === 0 ? "2026-09-28" : addDays(TODAY, -rng.int(2, 60)),
    title: rng.pick(["Clear Skin Diet Plan", "Hair Growth Nutrition Plan", "Anti-inflammatory Diet", "Glow Diet – 4 Weeks"]),
    goal: rng.pick(["Reduce acne flare-ups", "Support hair regrowth", "Improve skin texture", "Reduce inflammation"]),
    meals: [
      { time: "07:30 · Early morning", items: "Warm water with lemon, 5 soaked almonds, 2 walnuts" },
      { time: "09:00 · Breakfast", items: "Vegetable poha or moong dal chilla, 1 bowl curd, seasonal fruit" },
      { time: "11:30 · Mid-morning", items: "Coconut water or amla juice, handful of pumpkin seeds" },
      { time: "13:30 · Lunch", items: "2 multigrain rotis, dal, green sabzi, salad, buttermilk" },
      { time: "17:00 · Evening", items: "Green tea, roasted chana or sprouts chaat" },
      { time: "20:00 · Dinner", items: "Grilled paneer/fish, quinoa or brown rice, sautéed vegetables" },
    ],
  }))

// ---------------------------------------------------------------------------
// Consumables used per procedure
// ---------------------------------------------------------------------------
export const consumableUsage: ConsumableUsage[] = completed
  .filter((a) => a.date >= addDays(TODAY, -14))
  .flatMap((a) => {
    const proc = procedures.find((p) => p.id === a.procedureId)!
    return proc.consumables.map((c) => ({
      id: "",
      date: a.date,
      itemId: c.itemId,
      qty: c.qty,
      patientId: a.patientId,
      staffId: a.therapistId ?? a.doctorId,
      procedureId: a.procedureId,
      branchId: a.branchId,
    }))
  })
  .map((u, i) => ({ ...u, id: `CU-${pad(i + 1, 5)}` }))
  .reverse()

// ---------------------------------------------------------------------------
// Messaging, feedback, attendance, audit
// ---------------------------------------------------------------------------
const recentAppts = appointments.filter((a) => a.date >= addDays(TODAY, -7) && a.date <= addDays(TODAY, 1))

export const messageLog: MessageLog[] = recentAppts
  .flatMap((a) => {
    const out: Omit<MessageLog, "id">[] = [
      { templateId: a.status === "Cancelled" ? "TP-03" : "TP-01", patientId: a.patientId, branchId: a.branchId, channel: "WhatsApp", sentAt: `${addDays(a.date, -2)} ${addMinutes("09:00", rng.int(0, 600))}`, status: rng.pick(["Read", "Read", "Read", "Delivered", "Delivered", "Failed"] as const) },
    ]
    if (a.status === "Completed") {
      out.push({ templateId: "TP-05", patientId: a.patientId, branchId: a.branchId, channel: "WhatsApp", sentAt: `${a.date} ${addMinutes(a.end, 5)}`, status: rng.pick(["Read", "Read", "Delivered"] as const) })
      if (rng.chance(0.5)) out.push({ templateId: "TP-07", patientId: a.patientId, branchId: a.branchId, channel: rng.chance(0.85) ? "WhatsApp" : "SMS", sentAt: `${a.date} ${addMinutes(a.end, 120)}`, status: rng.pick(["Read", "Delivered", "Sent"] as const) })
    }
    return out
  })
  .sort((a, b) => b.sentAt.localeCompare(a.sentAt))
  .map((m, i) => ({ ...m, id: `MS-${pad(i + 1, 5)}` }))

const COMMENTS = {
  good: ["Dr. was very patient and explained everything clearly.", "Super clean clinic and on-time appointment!", "Visible results after just 3 sessions. Loved the staff.", "The therapist was gentle and professional.", "Booking via WhatsApp was so convenient."],
  mid: ["Good treatment, but waiting time was 25 minutes.", "Results are okay, expected a bit more.", "Billing took longer than expected."],
  bad: ["Had to wait almost an hour despite appointment.", "Felt the package pricing was not explained well."],
}

export const feedback: Feedback[] = completed
  .filter((a) => a.date >= addDays(TODAY, -30) && rng.chance(0.18))
  .map((a, i) => {
    const r = rng.next()
    const rating = r < 0.62 ? 5 : r < 0.84 ? 4 : r < 0.94 ? 3 : r < 0.98 ? 2 : 1
    const comment = rating >= 4 ? rng.pick(COMMENTS.good) : rating === 3 ? rng.pick(COMMENTS.mid) : rng.pick(COMMENTS.bad)
    return {
      id: `FB-${pad(i + 1)}`,
      patientId: a.patientId,
      doctorId: a.doctorId,
      branchId: a.branchId,
      date: a.date,
      rating,
      comment,
      sentToGoogle: rating === 5 && rng.chance(0.7),
      status: rating <= 3 ? rng.pick(["New", "Actioned"] as const) : rng.pick(["Reviewed", "New"] as const),
    }
  })
  .reverse()

export const attendance: Attendance[] = staff
  .filter((s) => !["super_admin", "admin"].includes(s.role) && s.branchId !== "BR-PUN")
  .flatMap((s) =>
    Array.from({ length: 15 }, (_, d) => {
      const date = addDays(TODAY, -d)
      const sunday = new Date(`${date}T00:00:00Z`).getUTCDay() === 0
      const leave = s.status === "On Leave"
      const r = rng.next()
      const status: Attendance["status"] = leave ? "Leave" : sunday && r < 0.6 ? "Absent" : r < 0.9 ? "Present" : r < 0.95 ? "Half Day" : "Leave"
      const checkIn = addMinutes("09:15", rng.int(0, 45))
      return {
        id: `AT-${s.id}-${d}`,
        staffId: s.id,
        branchId: s.branchId,
        date,
        checkIn: status === "Present" || status === "Half Day" ? checkIn : "—",
        checkOut: status === "Present" ? (d === 0 ? "—" : addMinutes("18:00", rng.int(0, 90))) : status === "Half Day" ? addMinutes("13:30", rng.int(0, 30)) : "—",
        status,
        available: status === "Present" && rng.chance(0.85),
      }
    })
  )

const AUDIT_ACTIONS: { action: AuditLog["action"]; entity: string }[] = [
  { action: "Viewed", entity: "Patient record" },
  { action: "Viewed", entity: "Clinical photos" },
  { action: "Updated", entity: "Appointment" },
  { action: "Created", entity: "Invoice" },
  { action: "Created", entity: "Clinical note" },
  { action: "Signed", entity: "Consent form" },
  { action: "Exported", entity: "Day-wise billing report" },
  { action: "Updated", entity: "Inventory stock" },
  { action: "Login", entity: "Staff portal" },
  { action: "Deleted", entity: "Draft invoice" },
]

export const auditLogs: AuditLog[] = Array.from({ length: 260 }, (_, i) => {
  const actor = rng.pick(staff)
  const evt = rng.pick(AUDIT_ACTIONS)
  const minutesAgo = i * rng.int(4, 22)
  const dayBack = Math.floor(minutesAgo / 600)
  return {
    id: `AU-${pad(i + 1, 5)}`,
    timestamp: `${addDays(TODAY, -dayBack)} ${addMinutes("09:00", 600 - (minutesAgo % 600))}`,
    user: actor.name,
    role: actor.role,
    action: evt.action,
    entity: evt.entity,
    entityId: evt.entity.includes("Patient") || evt.entity.includes("photos") ? rng.pick(patients).uhid : evt.entity === "Invoice" ? rng.pick(invoices).number : `#${rng.int(1000, 9999)}`,
    branchId: actor.branchId,
    ip: `10.${rng.int(1, 3)}.${rng.int(0, 255)}.${rng.int(2, 254)}`,
  }
})

export const notifications: AppNotification[] = [
  { id: "NF-1", title: "3 items below reorder level", description: "PRP Kit, Meso Cocktail and Glycolic Peel need restocking in Bandra.", time: "10 min ago", kind: "warning" },
  { id: "NF-2", title: "Room conflict prevented", description: "Laser Suite double-booking at 15:00 was blocked automatically.", time: "32 min ago", kind: "info" },
  { id: "NF-3", title: "₹48,200 collected via UPI", description: "Today's UPI collections crossed yesterday's total.", time: "1 hr ago", kind: "success" },
  { id: "NF-4", title: "New 1★ feedback", description: "A patient flagged long waiting time at South Extension.", time: "2 hrs ago", kind: "warning" },
]

export { templates }
