import { ApiError } from "@/lib/api/client"
import type { PhotoFolder } from "@/lib/server/photo-store"


/** A photo made small enough to keep: 1200 px on its longer side. `stamp` is written on a bar at the bottom. */
export async function readPhoto(file: Blob, stamp: string[] = []) {
  const url = URL.createObjectURL(file)
  try {
    const picture = Object.assign(new Image(), { src: url })
    await picture.decode()
    const scale = Math.min(1, 1200 / Math.max(picture.naturalWidth, picture.naturalHeight))
    const canvas = Object.assign(document.createElement("canvas"), { width: Math.round(picture.naturalWidth * scale), height: Math.round(picture.naturalHeight * scale) })
    const pen = canvas.getContext("2d")!
    pen.fillStyle = "#fff"
    pen.fillRect(0, 0, canvas.width, canvas.height)
    pen.drawImage(picture, 0, 0, canvas.width, canvas.height)
    if (stamp.length) drawStamp(pen, stamp)
    return canvas.toDataURL("image/jpeg", 0.8)
  } finally {
    URL.revokeObjectURL(url)
  }
}

function drawStamp(pen: CanvasRenderingContext2D, lines: string[]) {
  const { width, height } = pen.canvas
  const size = Math.max(12, Math.round(width / 30))
  const gap = Math.round(size * 0.6)
  const bar = lines.length * size * 1.35 + gap * 2
  pen.fillStyle = "rgba(0, 0, 0, 0.6)"
  pen.fillRect(0, height - bar, width, bar)
  pen.fillStyle = "#fff"
  pen.textBaseline = "top"
  lines.forEach((line, i) => {
    pen.font = `${i ? 500 : 700} ${size}px system-ui, sans-serif`
    pen.fillText(line, gap * 1.5, height - bar + gap + i * size * 1.35, width - gap * 3)
  })
}

/** Where a photo that the backend knows by its name is shown from. */
export const photoUrl = (name: string) => `/api/photos/${name}`

/** Puts a photo from `readPhoto` into a folder of the storage, as WebP, and gives its name. */
export async function uploadPhoto(folder: PhotoFolder, dataUrl: string) {
  const photo = await (await fetch(dataUrl)).blob()
  const answer = await fetch(`/api/photos?folder=${folder}`, { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: photo }).catch(() => null)
  const { name, title } = ((await answer?.json().catch(() => null)) ?? {}) as { name?: string; title?: string }
  if (!name) throw new ApiError({ status: answer?.status, title: title ?? "The photo could not be uploaded. Try again" })
  return name
}
