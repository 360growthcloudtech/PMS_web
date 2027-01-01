import "server-only"
import { createSign } from "node:crypto"
import sharp from "sharp"

// Photos of the clinic in Google Cloud Storage. The key stays on this server; browsers and the app only talk to /api/photos.
const TOKENS = "https://oauth2.googleapis.com/token"

const setting = (name: "GCP_CLIENT_EMAIL" | "GCP_PRIVATE_KEY" | "GCP_BUCKET_NAME") => {
  const value = process.env[name]
  if (!value) throw new Error(`Set ${name} in .env.local, see .env.example`)
  return value
}

let token: { text: string; until: number } | undefined
async function accessToken() {
  const now = Math.floor(Date.now() / 1000)
  if (token && token.until > now + 60) return token.text
  const part = (x: object) => Buffer.from(JSON.stringify(x)).toString("base64url")
  const text = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iss: setting("GCP_CLIENT_EMAIL"), scope: "https://www.googleapis.com/auth/devstorage.read_write", aud: TOKENS, iat: now, exp: now + 3600 })}`
  const signed = createSign("RSA-SHA256").update(text).sign(setting("GCP_PRIVATE_KEY").replace(/\\n/g, "\n"), "base64url")
  const answer = await fetch(TOKENS, { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${text}.${signed}` }) })
  if (!answer.ok) throw new Error(`Google refused the key of the photo storage: ${answer.status}`)
  const { access_token, expires_in } = (await answer.json()) as { access_token: string; expires_in: number }
  token = { text: access_token, until: now + expires_in }
  return access_token
}

/** What the storage has a folder for. Inside it every clinic has its own: "categories/{clinic}/{id}.webp". */
export const PHOTO_FOLDERS = ["categories", "treatments", "packages", "logos"] as const
export type PhotoFolder = (typeof PHOTO_FOLDERS)[number]

const MOST_PIXELS = 1600
/** Everything is kept as WebP. Done here because Safari cannot make WebP. Null when it is not a picture. */
export const toWebp = (photo: ArrayBuffer) =>
  sharp(photo)
    .rotate()
    .resize({ width: MOST_PIXELS, height: MOST_PIXELS, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer()
    .catch(() => null)

/** Never replaces a photo: every name is used once. */
export async function savePhoto(name: string, photo: Buffer) {
  const query = new URLSearchParams({ uploadType: "media", name, ifGenerationMatch: "0" })
  const answer = await fetch(`https://storage.googleapis.com/upload/storage/v1/b/${setting("GCP_BUCKET_NAME")}/o?${query}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "image/webp" },
    body: new Uint8Array(photo),
  })
  if (!answer.ok) throw new Error(`The photo storage answered ${answer.status}`)
}

/** Null when there is no such photo. */
export async function openPhoto(name: string) {
  const answer = await fetch(`https://storage.googleapis.com/storage/v1/b/${setting("GCP_BUCKET_NAME")}/o/${encodeURIComponent(name)}?alt=media`, { headers: { Authorization: `Bearer ${await accessToken()}` } })
  if (answer.status === 404) return null
  if (!answer.ok) throw new Error(`The photo storage answered ${answer.status}`)
  return answer.body
}
