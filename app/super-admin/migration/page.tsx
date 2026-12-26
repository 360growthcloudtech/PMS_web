import type { Metadata } from "next"
import { MigrationPage } from "@/components/modules/super-admin/migration"

export const metadata: Metadata = { title: "Data migration" }

export default function Page() {
  return <MigrationPage />
}
