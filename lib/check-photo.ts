// Makes a photo for the clinic check: it must be from today, and gets date, time and place written on it.
import { isAtBranch, type CheckBranch, type CheckPlace } from "@/lib/clinic-check"
import { formatDate, formatTime } from "@/lib/format"
import { readPhoto } from "@/lib/photo"
import { distanceText, metresApart, placeText } from "@/lib/place"
import { localDay, localTime, takenAt } from "@/lib/photo-date"

const MAX_PHOTO_MB = 20

/** Has a message for the person. */
export class PhotoProblem extends Error {
  constructor(
    message: string,
    readonly hint: string
  ) {
    super(message)
  }
}

/** Where this device is now. Undefined when the person says no, or the page is not opened with https. */
export const findPlace = () =>
  new Promise<CheckPlace | undefined>((done) => {
    if (!navigator.geolocation) return done(undefined)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => done({ lat: coords.latitude, lng: coords.longitude, within: Math.round(coords.accuracy) }),
      () => done(undefined),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 }
    )
  })

export async function makeCheckPhoto(file: File, from: "camera" | "upload", branch: CheckBranch) {
  if (file.size > MAX_PHOTO_MB * 1_048_576) throw new PhotoProblem("This photo is too big", `Use one up to ${MAX_PHOTO_MB} MB.`)
  const taken = await takenAt(file)
  // Some phones offer the gallery beside the camera. A new photo without a date inside is a file of this moment.
  const day = taken?.slice(0, 10) ?? (from === "camera" ? localDay(new Date(file.lastModified)) : undefined)
  if (!day) throw new PhotoProblem("This photo does not say when it was taken", "Photos from WhatsApp and screenshots lose their date. Take a new photo with your phone.")
  if (day !== localDay()) throw new PhotoProblem("This photo is not from today", `It was taken on ${formatDate(day)}. Take a new photo.`)
  const time = taken?.slice(11) ?? localTime()
  const place = from === "camera" ? await findPlace() : undefined
  if (from === "camera" && branch.place) {
    if (!place) throw new PhotoProblem("The location is off", "This branch takes only photos made at the clinic. Allow the location in your browser and take the photo again.")
    if (!isAtBranch(place, branch.place)) throw new PhotoProblem("This photo was not taken at the clinic", `The phone is ${distanceText(metresApart(place, branch.place))} away from ${branch.name}. If you are there, switch on the exact location.`)
  }
  const where = place ? `Location ${placeText(place)} (within ${place.within} m)` : from === "camera" ? "Location not shared" : "Uploaded, location not known"
  try {
    return { url: await readPhoto(file, [`${formatDate(day)}, ${formatTime(time)}`, where, branch.name]), time, place }
  } catch {
    throw new PhotoProblem("This file is not a picture", "Use a JPG, PNG or WebP file.")
  }
}
