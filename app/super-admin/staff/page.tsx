import type { Metadata } from "next"
import { StaffModule } from "@/components/modules/admin/staff"

export const metadata: Metadata = { title: "Practice staff" }

export default function Page() {
  return <StaffModule />
}
