import type { Metadata } from "next"
import { BillTemplateModule } from "@/components/modules/admin/bill-template"

export const metadata: Metadata = { title: "Bill & email" }

export default function Page() {
  return <BillTemplateModule />
}
