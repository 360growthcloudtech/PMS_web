import { openPhoto, PHOTO_FOLDERS } from "@/lib/server/photo-store"

const ID = "[0-9a-f-]{36}"
const NAME = new RegExp(`^(${PHOTO_FOLDERS.join("|")})/${ID}/${ID}\\.webp$`)

/** These photos are for everyone: the patient app shows them without a login. Nothing else in the storage can be opened here. */
export async function GET(_: Request, { params }: RouteContext<"/api/photos/[...name]">) {
  const name = (await params).name.join("/")
  if (!NAME.test(name)) return new Response(null, { status: 404 })
  const photo = await openPhoto(name).catch((error: unknown) => {
    console.error(error)
    return undefined
  })
  if (!photo) return new Response(null, { status: photo === null ? 404 : 502 })
  // A name never gets another photo.
  return new Response(photo, { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" } })
}
