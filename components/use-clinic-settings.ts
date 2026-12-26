"use client"

import { useSyncExternalStore } from "react"
import { defaultAccess, type StaffAccess } from "@/lib/access"
import { BILL_TEMPLATE, type BillTemplate } from "@/lib/bill-template"
import { CHAT_TEMPLATES, type ChatTemplate } from "@/lib/chat-templates"
import { CONSENT_TEMPLATES, LETTERHEAD, OVERALL_ID, type ConsentTemplate, type ConsentUse, type Letterhead } from "@/lib/consent-form"
import { type ClinicTargets, TARGETS } from "@/lib/targets"
import type { Staff } from "@/lib/types"
import { SUPPORT_QUERIES, type SupportQuery, WA_TEMPLATES, type WaTemplate } from "@/lib/whatsapp"

export interface CalendarSettings {
  /** First column of the week view. */
  firstDay: "monday" | "today"
  /** Minutes in one row of the calendar. */
  slot: number
}

// Everything set up under Utility besides people and prices. In memory only, like bookings.
interface ClinicSettings {
  calendar: CalendarSettings
  /** Staff id → permissions changed by hand; the rest follow their role. */
  access: Record<string, StaffAccess>
  consentForms: ConsentTemplate[]
  consentUse: ConsentUse
  /** Logo and address on every consent form. */
  letterhead: Letterhead
  chatTemplates: ChatTemplate[]
  waTemplates: WaTemplate[]
  supportQueries: SupportQuery[]
  bill: BillTemplate
  /** Monthly targets of each clinic. */
  targets: ClinicTargets[]
  /** `${branchId}:${cleanup id}` of storage clean-ups already done. */
  cleaned: string[]
}

let state: ClinicSettings = {
  calendar: { firstDay: "monday", slot: 15 },
  access: {},
  consentForms: CONSENT_TEMPLATES,
  consentUse: "treatment",
  letterhead: LETTERHEAD,
  chatTemplates: CHAT_TEMPLATES,
  waTemplates: WA_TEMPLATES,
  supportQueries: SUPPORT_QUERIES,
  bill: BILL_TEMPLATE,
  targets: TARGETS,
  cleaned: [],
}
const listeners = new Set<() => void>()

export function saveSettings(patch: Partial<ClinicSettings>) {
  state = { ...state, ...patch }
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export function useClinicSettings() {
  return useSyncExternalStore(subscribe, () => state, () => state)
}

export const saveCalendar = (patch: Partial<CalendarSettings>) => saveSettings({ calendar: { ...state.calendar, ...patch } })

export const accessOf = (person: Staff, access: ClinicSettings["access"]) => access[person.id] ?? defaultAccess(person.role)
export const saveAccess = (staffId: string, access: StaffAccess) => saveSettings({ access: { ...state.access, [staffId]: access } })

const put = <T extends { id: string }>(list: T[], item: T) => (list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item])

/** A treatment has one form, so it leaves any other form it was on. */
export function saveConsentForm(form: ConsentTemplate) {
  const others = state.consentForms.map((f) => (f.id === form.id || f.id === OVERALL_ID ? f : { ...f, procedureIds: f.procedureIds.filter((p) => !form.procedureIds.includes(p)) }))
  saveSettings({ consentForms: put(others, form) })
}

export const saveChatTemplate = (t: ChatTemplate) => saveSettings({ chatTemplates: put(state.chatTemplates, t) })

export const saveTargets = (t: ClinicTargets) => saveSettings({ targets: put(state.targets, t) })

export const switchWaTemplate = (id: string, enabled: boolean) => saveSettings({ waTemplates: state.waTemplates.map((t) => (t.id === id ? { ...t, enabled } : t)) })

export const sendSupportQuery = (q: SupportQuery) => saveSettings({ supportQueries: [...state.supportQueries, q] })

/** Both return a function that puts the list back. */
export function removeConsentForm(id: string) {
  const { consentForms } = state
  saveSettings({ consentForms: consentForms.filter((f) => f.id !== id) })
  return () => saveSettings({ consentForms })
}
export function removeChatTemplate(id: string) {
  const { chatTemplates } = state
  saveSettings({ chatTemplates: chatTemplates.filter((t) => t.id !== id) })
  return () => saveSettings({ chatTemplates })
}

/** For the message shown when money comes in: says the bill went out by email, when that is switched on. */
export const emailedNote = (paidInFull: boolean, email?: string) => (paidInFull && state.bill.autoEmail && email ? `PDF emailed to ${email}` : undefined)
