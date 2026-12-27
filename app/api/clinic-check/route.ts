import { networkInterfaces } from "node:os"
import { isSpot, readPoint, startPhoneCheck } from "@/lib/server/phone-checks"

/** On a developer's computer the portal is "localhost", which a phone cannot open. This is its address in the same Wi-Fi. */
const addressInWifi = () =>
  Object.values(networkInterfaces())
    .flat()
    .find((n) => n?.family === "IPv4" && !n.internal)?.address

/** Starts one code for one branch. */
export async function POST(request: Request) {
  const { branch, spots } = (await request.json().catch(() => ({}))) as { branch?: { name?: unknown; place?: unknown }; spots?: unknown }
  const name = branch?.name
  const place = branch?.place === undefined ? undefined : readPoint(branch.place)
  if (typeof name !== "string" || !name || name.length > 120 || (branch?.place !== undefined && !place) || !Array.isArray(spots) || !spots.length || !spots.every(isSpot)) return Response.json({}, { status: 400 })
  const started = startPhoneCheck({ name, place }, [...new Set(spots)])
  if (!started) return Response.json({}, { status: 503 })
  const here = new URL(request.headers.get("origin") ?? request.url)
  if (here.hostname === "localhost" || here.hostname === "127.0.0.1") here.hostname = addressInWifi() ?? here.hostname
  return Response.json({ ...started, link: `${here.origin}/phone/clinic-check#${started.token}` })
}
