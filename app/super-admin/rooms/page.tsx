import type { Metadata } from "next"
import { RoomsModule } from "@/components/modules/admin/rooms"

export const metadata: Metadata = { title: "Rooms & OT" }

export default function Page() {
  return <RoomsModule />
}
