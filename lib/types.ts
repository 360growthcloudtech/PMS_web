import type { Place } from "@/lib/place"
// Domain model for the PMS proof of concept.
// Every portal reads from the same centralized data layer in `lib/data`.


export type Role =
  | "super_admin"
  | "admin"
  | "user"
  | "doctor"
  | "therapist"
  | "counsellor"
  | "pharmacist"
  | "receptionist"

/** The name of a `Category`. */
export type ProcedureCategory = string

/** A kind of treatment, from the clinic's own list. */
export interface Category {
  id: string
  name: ProcedureCategory
  note?: string
  icon: "scissors" | "sparkles" | "droplets" | "zap" | "heart" | "leaf" | "syringe" | "sun" | "smile" | "flower" | "activity" | "tag"
  tone: "blue" | "amber" | "rose" | "sky" | "violet" | "emerald" | "teal"
}

export type Zone = "North" | "South" | "West" | "East"

export const MARKET_BUCKETS = [
  "Laser Hair Reduction",
  "Hair Transplant & Restoration",
  "PRP & GFC Hair",
  "Anti-Ageing & Injectables",
  "Skin Rejuvenation & Peels",
  "Acne & Scar Revision",
  "Body Contouring & Wellness",
  "Laser Toning & Pigmentation",
  "Dermatology Consultation",
  "Retail & Homecare",
] as const

export type MarketBucket = (typeof MARKET_BUCKETS)[number]

export type CardNetwork =
  | "Visa Domestic"
  | "Mastercard Domestic"
  | "RuPay"
  | "Amex (International)"
  | "Visa International"
  | "Mastercard International"

export type RoomType = "Consultation" | "Procedure" | "Laser" | "OT" | "Hair Transplant"

export interface Branch {
  id: string
  name: string
  code: string
  city: string
  zone?: Zone
  address: string
  phone: string
  /** Name of the person in charge. */
  inCharge: string
  hours: WeekHours
  /** Only active branches take bookings and show in the branch list. */
  status: "Active" | "Onboarding" | "Inactive"
  email?: string
  gstin?: string
  whatsappNumber?: string
  /** Photos of the clinic check must be taken near it. Not set: they can come from anywhere. */
  place?: Place
  /** Treatment prices that differ here, by procedure id. */
  prices?: Record<string, number>
  /** Procedure ids this branch does not do. */
  notOffered?: string[]
}

/** How patients can be seen: at the clinic, by video, or either. */
export type VisitMode = "clinic" | "video" | "both"

export interface Shift {
  start: string
  end: string
  /** In-clinic when missing. */
  mode?: VisitMode
}

/** Monday first; null is a day off. */
export type WeekHours = (Shift | null)[]

export interface StaffLeave {
  id: string
  staffId: string
  from: string
  to: string
  reason: string
}

export interface Staff {
  id: string
  name: string
  role: Role
  branchId: string
  phone: string
  email: string
  speciality?: string
  qualification?: string
  experience: number
  fee?: number
  hours: WeekHours
  procedures?: string[]
  rating: number
  status: "Active" | "On Leave" | "Inactive"
  joinedOn: string
}

export interface Patient {
  id: string
  uhid: string
  name: string
  /** Photo URL. An illustrated portrait is shown when missing. */
  photo?: string
  gender: "Female" | "Male" | "Other"
  age: number
  dob: string
  phone: string
  email: string
  branchId: string
  city: string
  bloodGroup: string
  altPhone?: string
  address?: string
  pincode?: string
  language?: string
  occupation?: string
  abhaId?: string
  family?: { name: string; relation: string; phone: string }[]
  medicalHistory?: string[]
  notify?: { sms: boolean; email: boolean; messages: string[] }
  registeredOn: string
  lastVisit: string
  source: "Walk-in" | "Online Link" | "QR Code" | "Referral" | "Instagram" | "Google" | "Migrated"
  tags: string[]
  allergies: string
  loyaltyPoints: number
  pendingDue: number
  totalSpent: number
  visits: number
  status: "Active" | "Inactive"
}

export interface Procedure {
  id: string
  name: string
  category: ProcedureCategory
  price: number
  duration: number
  roomType: RoomType
  consumables: { itemId: string; qty: number }[]
  gst: number
  active: boolean
  /** For staff: what the price includes, who it suits. */
  notes?: string
}

export interface Room {
  id: string
  name: string
  branchId: string
  type: RoomType
  equipment: string
  status: "Available" | "Occupied" | "Cleaning" | "Maintenance"
}

export type AppointmentStatus =
  | "Booked"
  | "Confirmed"
  | "Arrived"
  | "Waiting"
  | "In Session"
  | "Completed"
  | "Cancelled"
  | "No Show"

export interface Appointment {
  id: string
  patientId: string
  doctorId: string
  therapistId?: string
  procedureId: string
  branchId: string
  roomId: string
  date: string
  start: string
  end: string
  status: AppointmentStatus
  type: "Consultation" | "Procedure" | "Follow-up"
  source: "Online" | "Walk-in" | "Phone" | "WhatsApp"
  arrivedAt?: string
}

/** Time during which a doctor (or the whole branch) cannot be booked. */
export interface CalendarBlock {
  id: string
  branchId: string
  /** Undefined blocks every doctor in the branch. */
  doctorId?: string
  date: string
  start: string
  end: string
  allDay: boolean
  reason: string
}

export type PaymentMode = "Cash" | "Card" | "UPI" | "Package"

export interface InvoiceItem {
  description: string
  /** A treatment category, "Consultation" or "Product". */
  category: ProcedureCategory
  qty: number
  rate: number
  gst: number
}

export interface Invoice {
  id: string
  /** Visit this bill is for; missing on counter sales. */
  appointmentId?: string
  number: string
  patientId: string
  branchId: string
  doctorId: string
  date: string
  items: InvoiceItem[]
  subtotal: number
  gstAmount: number
  discount: number
  loyaltyRedeemed: number
  total: number
  paid: number
  mode: PaymentMode
  cardNetwork?: CardNetwork
  isInternationalCard?: boolean
  recordedBranchId?: string
  status: "Paid" | "Partial" | "Pending"
  category: InvoiceItem["category"]
}

export interface PatientPackage {
  id: string
  patientId: string
  branchId: string
  name: string
  procedureId: string
  totalSessions: number
  usedSessions: number
  purchasedOn: string
  validTill: string
  amount: number
  /** The ready package it was sold as. A plan with several treatments gives the patient one of these for each; only the first has this. */
  planId?: string
}

export interface PackageItem {
  procedureId: string
  sessions: number
}

/** A ready package the clinic sells. */
export interface PackagePlan {
  id: string
  name: string
  items: PackageItem[]
  /** Before tax. */
  price: number
  /** How long the patient has to use it. */
  months: number
  active: boolean
  /** Empty: every branch. */
  branchIds?: string[]
  notes?: string
}

export interface LoyaltyTxn {
  id: string
  patientId: string
  date: string
  /** "Adjusted" is a change made by staff; `reference` then holds the reason. */
  type: "Earned" | "Redeemed" | "Bonus" | "Expired" | "Adjusted"
  points: number
  reference: string
  balance: number
  /** Staff who made the change. */
  byId?: string
}

export interface InventoryItem {
  id: string
  name: string
  sku: string
  category: "Medicine" | "Injectable" | "Topical" | "Disposable" | "Laser Consumable" | "Hair Care" | "Retail" | "Equipment"
  unit: string
  stock: number
  reorderLevel: number
  /** Last purchase price. */
  unitCost: number
  /** Selling price before GST; 0 when the item is only used in the clinic. */
  price: number
  branchId: string
  /** Nearest expiry among the batches; empty when nothing in stock expires. */
  expiry: string
  supplier: string
  manufacturer?: string
  /** Percent; undefined until someone sets it. */
  gst?: number
  /** Only for drugs. */
  drug?: { form: string; strength: string; /** Offered while writing a prescription. */ prescribe: boolean; /** Goes into the prescription's advice. */ instructions: string }
  /** Earliest expiry first. */
  batches: StockBatch[]
  /** Price notes for staff. */
  notes?: string
}

export interface StockBatch {
  /** Batch or serial number; may be empty for supplies and equipment. */
  no: string
  /** Empty when it does not expire. */
  expiry: string
  qty: number
  cost: number
}

/** One movement of stock, in or out. */
export interface StockMove {
  id: string
  date: string
  itemId: string
  branchId: string
  type: "Purchase" | "Opening stock" | "Sold" | "Used in clinic" | "Expired" | "Damaged" | "Returned to supplier" | "Count difference"
  /** Negative when stock goes out. */
  qty: number
  batch: string
  details: string
  byId: string
}

export interface ConsumableUsage {
  id: string
  date: string
  itemId: string
  qty: number
  patientId: string
  staffId: string
  procedureId: string
  branchId: string
}

export interface ClinicalNote {
  id: string
  patientId: string
  authorId: string
  date: string
  time: string
  type: "Consultation" | "Session" | "Counselling"
  title: string
  text: string
}

export interface Prescription {
  id: string
  patientId: string
  doctorId: string
  date: string
  diagnosis: string
  medicines: { name: string; dosage: string; frequency: string; duration: string }[]
  advice: string
}

export type RecordBody =
  | { kind: "vitals"; vitals: { label: string; value: string }[] }
  | { kind: "note"; fields: { label: string; text: string }[] }
  | { kind: "prescription"; prescription: Prescription }
  | { kind: "files"; caption: string; files: { name: string; url: string; image: boolean; size: number }[] }
  | { kind: "lab"; tests: string[]; instructions: string }
  | { kind: "plan"; items: { procedureId: string; sessions: number }[]; note: string }
  | { kind: "procedures"; procedureIds: string[]; note: string }

export type RecordKind = RecordBody["kind"]

/** Something added to a patient's chart, usually during a visit. */
export type VisitRecord = {
  id: string
  patientId: string
  appointmentId?: string
  byId: string
  date: string
  time: string
} & RecordBody

/** One heading of a consent form with the text under it. The text is HTML from the rich text editor. */
export interface ConsentSection {
  id: string
  heading: Record<"en" | "hi", string>
  body: Record<"en" | "hi", string>
}

/** The words of a consent form, in both languages. */
export interface ConsentWording {
  title: Record<"en" | "hi", string>
  sections: ConsentSection[]
}

export interface Consent {
  id: string
  patientId: string
  procedureId: string
  date: string
  status: "Signed" | "Pending"
  signedVia: "Tablet" | "Online Link" | "Paper Upload"
  witness: string
  /** Missing on older records, which only say that a consent was signed. */
  details?: {
    language: "en" | "hi"
    time?: string
    doctorId?: string
    /** The wording as it was signed, so later edits to the form do not change it. */
    form?: ConsentWording
    /** Relation is set when someone signed for the patient. */
    signedBy: { name: string; relation?: string }
    photosRecord: boolean
    photosShare: boolean
    /** Number whose OTP confirmed a digital consent. */
    otpPhone?: string
    /** Photos or PDFs of the form, when signed on paper. */
    pages: { name: string; url: string; image: boolean }[]
  }
}

export interface ClinicalPhoto {
  id: string
  patientId: string
  procedureId: string
  date: string
  label: "Before" | "After" | "Progress"
  area: string
  hue: number
}

export interface DietChart {
  id: string
  patientId: string
  doctorId: string
  date: string
  title: string
  goal: string
  meals: { time: string; items: string }[]
}

export interface MessageLog {
  id: string
  templateId: string
  patientId: string
  branchId: string
  channel: "WhatsApp" | "SMS" | "Email"
  sentAt: string
  status: "Sent" | "Delivered" | "Read" | "Failed"
}

export interface Feedback {
  id: string
  patientId: string
  doctorId: string
  branchId: string
  date: string
  rating: number
  comment: string
  sentToGoogle: boolean
  /** New until the clinic approves (Active) or rejects (Inactive) it; others see only active ones. */
  status: "New" | "Active" | "Inactive"
}

export interface Attendance {
  id: string
  staffId: string
  branchId: string
  date: string
  checkIn: string
  checkOut: string
  status: "Present" | "Absent" | "Leave" | "Half Day"
  available: boolean
}

export interface AuditLog {
  id: string
  timestamp: string
  user: string
  role: Role | "patient"
  action: "Viewed" | "Created" | "Updated" | "Deleted" | "Exported" | "Login" | "Signed"
  entity: string
  entityId: string
  branchId: string
  ip: string
}

export interface AppNotification {
  id: string
  title: string
  description: string
  time: string
  kind: "info" | "warning" | "success"
}
