// When a photo was taken, as the camera wrote it into the file (EXIF). The date of the file itself is no proof:
// a photo of yesterday that arrives by chat today is a file of today.

const MARK = [0x45, 0x78, 0x69, 0x66, 0, 0] // "Exif", then two zeros
const EXIF_PART = 0x8769
const TAKEN = 0x9003

/** "2026-12-27 09:14" in the time of the camera, or undefined when the file does not say it. */
export async function takenAt(file: Blob): Promise<string | undefined> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  let at = -1
  do at = bytes.indexOf(MARK[0], at + 1)
  while (at >= 0 && !MARK.every((b, i) => bytes[at + i] === b))
  if (at < 0) return undefined

  const data = new DataView(bytes.buffer, at + MARK.length)
  try {
    const little = data.getUint16(0) === 0x4949
    const short = (p: number) => data.getUint16(p, little)
    const long = (p: number) => data.getUint32(p, little)
    /** Where the entry with this tag keeps its value. */
    const find = (list: number, tag: number) => {
      for (let i = 0; i < short(list); i++) {
        const entry = list + 2 + i * 12
        if (short(entry) === tag) return long(entry + 8)
      }
    }
    const part = find(long(4), EXIF_PART)
    const text = part === undefined ? undefined : find(part, TAKEN)
    if (text === undefined) return undefined
    const [, y, m, d, time] = /^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d)/.exec(String.fromCharCode(...Array.from({ length: 19 }, (_, i) => data.getUint8(text + i)))) ?? []
    return y && `${y}-${m}-${d} ${time}`
  } catch {
    // Cut or damaged: the same as no date.
    return undefined
  }
}

const pad = (n: number) => String(n).padStart(2, "0")
/** The day on this device. The sample data has its own fixed "today", but a photo is real. */
export const localDay = (at = new Date()) => `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`
export const localTime = (at = new Date()) => `${pad(at.getHours())}:${pad(at.getMinutes())}`
