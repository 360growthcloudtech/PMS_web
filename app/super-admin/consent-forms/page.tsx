import type { Metadata } from "next"
import { ConsentFormsModule } from "@/components/modules/admin/consent-forms"

export const metadata: Metadata = { title: "Consent forms" }

export default function Page() {
  return <ConsentFormsModule />
}
