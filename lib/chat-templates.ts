import { getBranch, NOW_TIME, ORGANISATION, procedureName, staffName, TODAY } from "@/lib/data"
import { formatDate, formatTime } from "@/lib/format"
import type { Appointment, Patient } from "@/lib/types"

export const CHAT_CATEGORIES = ["Appointment", "After treatment", "Medicines", "General"] as const

export interface ChatTemplate {
  id: string
  title: string
  category: (typeof CHAT_CATEGORIES)[number]
  text: string
  /** Shown as a one-tap reply under the chat. */
  pinned: boolean
}

export const CHAT_PLACEHOLDERS: { key: string; label: string }[] = [
  { key: "patient", label: "Patient name" },
  { key: "doctor", label: "Doctor" },
  { key: "treatment", label: "Treatment" },
  { key: "date", label: "Visit date" },
  { key: "time", label: "Visit time" },
  { key: "clinic", label: "Clinic" },
  { key: "phone", label: "Clinic phone" },
]

/** What the placeholders stand for in one patient's chat. Visit details come from the next booking. */
export function chatValues(patient: Patient | undefined, appointments: Appointment[]): Record<string, string | undefined> {
  const next = appointments
    .filter((a) => a.patientId === patient?.id && ["Booked", "Confirmed"].includes(a.status) && (a.date > TODAY || (a.date === TODAY && a.start >= NOW_TIME)))
    .sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start))[0]
  const branch = patient && getBranch(patient.branchId)
  return {
    patient: patient?.name,
    clinic: `${ORGANISATION.name}${branch ? `, ${branch.name}` : ""}`,
    phone: branch?.phone,
    ...(next && { doctor: staffName(next.doctorId), treatment: procedureName(next.procedureId), date: formatDate(next.date), time: formatTime(next.start) }),
  }
}

export const CHAT_TEMPLATES: ChatTemplate[] = [
  { id: "CT-1", title: "Come 10 minutes early", category: "Appointment", pinned: true, text: "Hi {patient}, please arrive 10 minutes early for your visit on {date} at {time}." },
  { id: "CT-2", title: "Visit confirmed", category: "Appointment", pinned: false, text: "Hi {patient}, your {treatment} with {doctor} is confirmed for {date} at {time}. See you at {clinic}." },
  { id: "CT-3", title: "Before your treatment", category: "Appointment", pinned: false, text: "Hi {patient}, before your {treatment} on {date}, please come with a clean face and no make-up. Tell us if you are taking any new medicine." },
  { id: "CT-4", title: "Missed visit", category: "Appointment", pinned: false, text: "Hi {patient}, we missed you today. Tell us a day and time that suits you and we will book you again." },
  { id: "CT-5", title: "How are you feeling?", category: "After treatment", pinned: true, text: "Hi {patient}, how are you feeling after the session? Is there any redness, swelling or pain?" },
  { id: "CT-6", title: "Care at home", category: "After treatment", pinned: false, text: "Please use sunscreen, stay out of direct sun and do not rub the area for 24 hours. A little redness is normal for a day or two." },
  { id: "CT-7", title: "Send a photo", category: "After treatment", pinned: false, text: "Please send a clear photo of the area in daylight, so the doctor can check how it is healing." },
  { id: "CT-8", title: "Take medicines on time", category: "Medicines", pinned: false, text: "Please take the medicines as written in your prescription and finish the full course. You can see it in the app under Medical records." },
  { id: "CT-9", title: "Stop and call us", category: "Medicines", pinned: false, text: "If you get a rash, itching or trouble breathing, stop the medicine and call us at once on {phone}." },
  { id: "CT-10", title: "Call if it gets worse", category: "General", pinned: true, text: "Please call the clinic on {phone} if it gets worse." },
  { id: "CT-11", title: "Doctor will reply", category: "General", pinned: false, text: "Thank you for your message. The doctor will read it and reply today." },
  { id: "CT-12", title: "Bill is in the app", category: "General", pinned: false, text: "Hi {patient}, your bill is ready. You can see and download it in the app under Bills & packages." },
]
