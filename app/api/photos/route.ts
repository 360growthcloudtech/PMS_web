import type { NextRequest } from "next/server"
import type { StaffProfile } from "@/lib/api/clinic"
import { PHOTO_FOLDERS, savePhoto, toWebp } from "@/lib/server/photo-store"

/** The portal sends photos already made small. */
const MAX_BYTES = 2_000_000
const no = (status: number, title: string) => Response.json({ title }, { status })

/**
 * Keeps a photo as WebP in the folder asked for, such as /api/photos?folder=categories, and answers its name. The backend then saves the name.
 * The login cookie is checked by the backend, so the portal and the backend must share one host name, as on localhost.
 */
export async function POST(request: NextRequest) {
  const folder = PHOTO_FOLDERS.find((f) => f === request.nextUrl.searchParams.get("folder"))
  if (!folder) return no(400, "Something went wrong. Please try again")
  if (request.headers.get("content-type") !== "image/jpeg") return no(415, "Use a photo")
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return no(413, "This photo is too big")

  const server = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "")
  const login = await fetch(`${server}/api/v1/clinic/login`, { headers: { Cookie: request.headers.get("cookie") ?? "" }, cache: "no-store" }).catch(() => null)
  if (!login) return no(502, "No connection to the server. Try again")
  if (!login.ok) return no(login.status, "Please sign in again")
  const me = (await login.json()) as StaffProfile
  if (!me.isSuperAdmin && me.levels.Prices !== "Edit") return no(403, "You do not have access to this")

  const photo = await request.arrayBuffer()
  if (photo.byteLength > MAX_BYTES) return no(413, "This photo is too big")
  const webp = await toWebp(photo)
  if (!webp) return no(415, "Use a photo")

  const name = `${folder}/${me.clinicId}/${crypto.randomUUID()}.webp`
  try {
    await savePhoto(name, webp)
  } catch (error) {
    console.error(error)
    return no(502, "The photo could not be saved. Try again")
  }
  return Response.json({ name })
}
