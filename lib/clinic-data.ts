import { api } from "@/lib/api/client"
import { shared } from "@/lib/api/list"

// The real data of the clinic. Pages that are not connected yet use the sample data in lib/data.
export const branchList = shared(() => api.branches.list())
/** Rooms of the whole clinic, with the branches that have them. */
export const roomList = shared(() => api.rooms.list())
export const categoryList = shared(() => api.categories.list())
export const treatmentList = shared(() => api.treatments.list())
export const packagePlanList = shared(() => api.packagePlans.list())
/** The forms that patients sign, with everything that is printed on them. */
export const consentSetup = shared(() => api.consentForms.read())
/** Rules for bookings and packages. Only for the super admin. */
export const clinicRules = shared(() => api.settings.read())
export const clinicDetails = shared(() => api.settings.clinic())
/** The lowest level first. */
export const patientLevels = shared(() => api.settings.levels())
export const staffList = shared(() => api.staff.list())
/** Job titles and treatments for the form. */
export const staffChoices = shared(() => api.staff.choices())
/** Leave of the last year, of today and of later. */
export const leaveList = shared(() => api.leaves.list())

/** Runs a change and then shows the new state. When only the second part fails, the change is saved all the same. */
export async function change(work: Promise<void>, ...lists: { reload: () => Promise<void> }[]) {
  await work
  await Promise.all(lists.map((list) => list.reload()))
}
