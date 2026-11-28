import type { Metadata } from "next"
import { AttendanceModule } from "@/components/modules/admin/attendance"

export const metadata: Metadata = { title: "Attendance" }

export default function Page() {
  return <AttendanceModule />
}
