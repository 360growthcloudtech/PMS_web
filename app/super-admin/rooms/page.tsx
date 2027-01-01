import type { Metadata } from "next"
import { RoomsModule } from "@/components/modules/admin/rooms"

export const metadata: Metadata = { title: "Rooms" }

export default function Page() {
  return <RoomsModule />
}
