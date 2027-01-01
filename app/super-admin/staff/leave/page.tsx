import type { Metadata } from "next"
import { LeaveModule } from "@/components/modules/admin/leave"

export const metadata: Metadata = { title: "Leave" }

export default function Page() {
  return <LeaveModule />
}
