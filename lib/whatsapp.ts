import { ORGANISATION } from "@/lib/data"
import { fillText } from "@/lib/placeholders"

export type WaCategory = "Utility" | "Marketing" | "Authentication"
export type WaButton = { kind: "link" | "call"; label: string; value: string } | { kind: "reply"; label: string }

/** Written by the software owner. A clinic can only switch it on or off. */
export interface WaTemplate {
  id: string
  name: string
  category: WaCategory
  trigger: TriggerId
  language: string
  header: string
  body: string
  footer: string
  button?: WaButton
  enabled: boolean
  sent: number
  delivered: number
  read: number
}

export const CATEGORY_TEXT: Record<WaCategory, { label: string; hint: string }> = {
  Utility: { label: "Service update", hint: "About a visit, bill or treatment" },
  Marketing: { label: "Offer or news", hint: "Goes only to patients who agreed to get offers" },
  Authentication: { label: "Login code", hint: "One-time codes" },
}

/** What makes a message go out. */
export const TRIGGERS = {
  booked: "Appointment booked",
  dayBefore: "24 hours before the visit",
  cancelled: "Appointment cancelled",
  missed: "Patient did not come",
  afterVisit: "2 hours after the visit",
  bill: "Bill made",
  due: "Payment due for 3 days",
  session: "Package session used",
  diet: "Diet chart shared",
  birthday: "Patient's birthday",
  login: "Patient signs in to the app",
}
export type TriggerId = keyof typeof TRIGGERS

const SAMPLE = {
  patient: "Ananya",
  clinic: `${ORGANISATION.name}, Bandra West`,
  doctor: "Dr. Sana Qureshi",
  treatment: "HydraFacial",
  date: "14 Oct",
  time: "4:15 PM",
  bill: "INV-02880",
  amount: "₹6,490",
  points: "64",
  balance: "669",
  left: "3",
  code: "482 916",
}
export const withSample = (text: string) => fillText(text, SAMPLE)

const STOP_FOOTER = "Reply STOP to stop offers"

/** A question or wish the clinic sends to the software owner. */
export interface SupportQuery {
  id: string
  topic: string
  message: string
  /** "2026-10-12 12:30" */
  sentAt: string
  reply?: string
}
export const NEW_TEMPLATE = "I need a new template"
export const CHANGE_TEMPLATE = "Change a template"
export const SUPPORT_TOPICS = [NEW_TEMPLATE, CHANGE_TEMPLATE, "Messages are not reaching patients", "Something else"]

export const SUPPORT_QUERIES: SupportQuery[] = [
  { id: "SQ-01", topic: NEW_TEMPLATE, message: "Please add a birthday message for our patients.", sentAt: "2026-10-05 11:20", reply: "Added. You will find “Birthday wish” in your templates. Switch it on when you want to use it." },
  { id: "SQ-02", topic: NEW_TEMPLATE, message: "We need a message in Hindi for when an appointment is booked. Many of our patients read only Hindi.", sentAt: "2026-10-11 17:45" },
]

const link = (label: string, path: string): WaButton => ({ kind: "link", label, value: `https://${ORGANISATION.website}/${path}` })
const template = (id: string, name: string, trigger: TriggerId, counts: [number, number, number], text: Pick<WaTemplate, "body"> & Partial<WaTemplate>): WaTemplate => ({
  id,
  name,
  trigger,
  category: "Utility",
  language: "English",
  header: "",
  footer: "",
  enabled: true,
  sent: counts[0],
  delivered: counts[1],
  read: counts[2],
  ...text,
})

export const WA_TEMPLATES: WaTemplate[] = [
  template("TP-01", "Appointment confirmed", "booked", [4820, 4766, 4310], { header: "Your visit is confirmed", body: "Hi {patient}, your {treatment} with {doctor} is confirmed for {date} at {time}. See you at {clinic} soon.", button: { kind: "reply", label: "Change the time" } }),
  template("TP-02", "Reminder, 1 day before", "dayBefore", [4512, 4470, 3988], { body: "Hi {patient}, a reminder of your visit tomorrow at {time} with {doctor}. Please arrive 10 minutes early.", button: { kind: "reply", label: "I will come" } }),
  template("TP-03", "Appointment cancelled", "cancelled", [612, 604, 520], { body: "Hi {patient}, your visit on {date} has been cancelled. You can book again at any time.", button: link("Book again", "book") }),
  template("TP-05", "Bill with loyalty points", "bill", [3904, 3871, 3420], { header: "Thank you for your payment", body: "Hi {patient}, bill {bill} for {amount} is ready. You earned {points} loyalty points and now have {balance} in all.", button: link("See the bill", "bills") }),
  template("TP-06", "Payment reminder", "due", [842, 829, 688], { body: "Hi {patient}, {amount} is still due on bill {bill}. You can pay online or at the clinic.", button: link("Pay now", "pay") }),
  template("TP-08", "Package session used", "session", [1766, 1750, 1540], { body: "Hi {patient}, 1 session of {treatment} was used today. You have {left} sessions left in your package." }),
  template("TP-04", "Diet chart shared", "diet", [1380, 1371, 1202], { body: "Hi {patient}, {doctor} has shared your diet chart. Open it in the app to see your meals.", button: link("Open diet chart", "diet") }),
  template("TP-07", "Ask for a review", "afterVisit", [2950, 2911, 2304], { category: "Marketing", body: "Hi {patient}, how was your visit with {doctor} today? It takes 10 seconds to tell us.", footer: STOP_FOOTER, button: link("Rate your visit", "review") }),
  template("TP-09", "Login code", "login", [5210, 5198, 5011], { category: "Authentication", body: `Your ${ORGANISATION.name} login code is {code}. It works for 5 minutes. Do not share it.` }),
  template("TP-13", "Birthday wish", "birthday", [0, 0, 0], { category: "Marketing", enabled: false, body: "Happy birthday, {patient}! Everyone at {clinic} wishes you a wonderful year.", footer: STOP_FOOTER }),
  template("TP-14", "Missed visit", "missed", [0, 0, 0], { enabled: false, body: "Hi {patient}, we missed you today. Pick a new time that suits you.", button: link("Book a new time", "book") }),
]
