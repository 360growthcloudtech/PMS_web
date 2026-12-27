import type { NextRequest } from "next/server"
import { addPhonePhoto, isSpot, MAX_PHOTO, openPhoneCheck, readCheckPlace, readPhoneCheck, sendPhoneCheck } from "@/lib/server/phone-checks"

type Context = { params: Promise<{ token: string }> }
const closed = () => Response.json({}, { status: 410 })

/** The computer asks this every few seconds. */
export async function GET(request: NextRequest, { params }: Context) {
  const state = readPhoneCheck((await params).token, request.headers.get("x-key") ?? "")
  return state ? Response.json(state) : closed()
}

/** The phone: opens the code, gives one photo after the other, then submits. */
export async function POST(request: NextRequest, { params }: Context) {
  const { token } = await params
  if (Number(request.headers.get("content-length") ?? 0) > MAX_PHOTO + 1000) return Response.json({}, { status: 413 })
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const phone = body.phone
  if (typeof phone !== "string" || phone.length < 16 || phone.length > 64) return Response.json({}, { status: 400 })

  if (body.step === "open") {
    const check = openPhoneCheck(token, phone)
    return check ? Response.json(check) : closed()
  }
  if (body.step === "submit") return sendPhoneCheck(token, phone) ? Response.json({}) : closed()

  const { spot, url, time, place } = body
  if (!isSpot(spot) || typeof url !== "string" || !/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(url) || url.length > MAX_PHOTO || typeof time !== "string" || !/^\d\d:\d\d$/.test(time)) return Response.json({}, { status: 400 })
  return addPhonePhoto(token, phone, spot, { url, time, place: readCheckPlace(place) }) ? Response.json({}) : closed()
}
