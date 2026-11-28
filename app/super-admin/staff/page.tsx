import type { Metadata } from "next"
import { StaffModule } from "@/components/modules/admin/staff"

export const metadata: Metadata = { title: "Staff & doctors" }

export default function Page() {
  return <StaffModule />
}
