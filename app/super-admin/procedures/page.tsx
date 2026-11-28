import type { Metadata } from "next"
import { ProceduresModule } from "@/components/modules/admin/procedures"

export const metadata: Metadata = { title: "Procedures" }

export default function Page() {
  return <ProceduresModule />
}
