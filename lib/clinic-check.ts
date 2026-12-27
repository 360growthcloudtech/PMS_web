// The daily photos of a branch. They show the people in charge that the staff are in uniform, the clinic is
// clean and the front desk is in order.

import { metresApart, type Place } from "@/lib/place"

export const CHECK_SPOTS = {
  entrance: { label: "Entrance", look: "Signboard lit, door and glass clean" },
  desk: { label: "Front desk", look: "Counter clear, files and cables put away" },
  waiting: { label: "Waiting area", look: "Chairs in line, floor and table clean" },
  deskTeam: { label: "Front desk team", look: "Everyone in uniform, with a name badge" },
  treatmentTeam: { label: "Doctors & therapists", look: "Coat or uniform clean, hair tied" },
  consultation: { label: "Consultation room", look: "Desk and chairs clean and tidy" },
  treatment: { label: "Treatment room", look: "Fresh sheet on the bed, bin empty" },
  tools: { label: "Machines & tools", look: "Clean, covered and in their place" },
  pharmacy: { label: "Pharmacy shelf", look: "Products in rows, no empty boxes" },
  washroom: { label: "Washroom", look: "Dry floor, soap and paper filled" },
}
export type CheckSpot = keyof typeof CHECK_SPOTS
export const SPOT_IDS = Object.keys(CHECK_SPOTS) as CheckSpot[]

/** Where a photo was taken. `within` is how exact it is, in metres. */
export interface CheckPlace extends Place {
  within: number
}

/** A photo may be taken this far from the point saved for the branch. Inside a building a phone is not exact. */
export const MAX_AWAY = 200
/** How much of the phone's own doubt counts for it. A phone that knows only the area does not pass. */
const MAX_DOUBT = 100
export const isAtBranch = (photo: CheckPlace, branch: Place) => metresApart(photo, branch) - Math.min(photo.within, MAX_DOUBT) <= MAX_AWAY

/** The branch of a photo: its name, and its point on the map when one is saved. */
export interface CheckBranch {
  name: string
  place?: Place
}

/** One photo as it comes from the phone. */
export interface PhonePhoto {
  url: string
  time: string
  place?: CheckPlace
}

export interface CheckPhoto {
  /** Missing for the sample days: a drawing is shown instead. */
  url?: string
  /** Uploaded ones must be from today too, but a date in a file can be changed, so the person who checks sees which way it came. */
  from: "camera" | "upload"
  /** When it was taken. */
  time: string
  /** Only for photos of the camera, when the person allowed it. */
  place?: CheckPlace
  byId: string
  mark?: "good" | "bad"
  /** Why it is not good. Stays with the new photo until that one is checked. */
  note?: string
}

export interface ClinicCheck {
  branchId: string
  date: string
  photos: Partial<Record<CheckSpot, CheckPhoto>>
  /** Set once all photos are there. */
  sent?: { byId: string; time: string }
  checkedById?: string
}

export const CHECK_STATUS = {
  none: { label: "Not sent", hint: "The photos of this day are missing" },
  sent: { label: "To check", hint: "All photos are there and wait for your check" },
  fix: { label: "Needs work", hint: "At least one photo is not good" },
  good: { label: "All good", hint: "Every photo was checked and is good" },
}
export type CheckStatus = keyof typeof CHECK_STATUS

export const photosOf = (check?: ClinicCheck) => SPOT_IDS.filter((id) => check?.photos[id]).length

export function checkStatus(check?: ClinicCheck): CheckStatus {
  if (!check?.sent) return "none"
  const marks = SPOT_IDS.map((id) => check.photos[id]?.mark)
  return marks.includes("bad") ? "fix" : marks.every((m) => m === "good") ? "good" : "sent"
}

export const BAD_REASONS = ["Not clean", "Not in uniform", "Not tidy", "Something is broken", "Photo is not clear"]
