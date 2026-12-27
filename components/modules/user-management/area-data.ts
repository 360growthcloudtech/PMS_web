"use client"

import { useMemo } from "react"
import { useAppointments } from "@/components/appointment-store"
import { useBranch } from "@/components/branch-context"
import { useClinicRecords, withSessionsUsed } from "@/components/use-clinic-records"
import { useClinicSetup } from "@/components/use-clinic-setup"
import { usePatients } from "@/components/use-patients"
import { addDays, branchName, getRoom, inBranch, packages, patientName, priceAt, procedureName, staffName, sumInvoices, TODAY } from "@/lib/data"
import { formatDate, formatINR, formatNumber, formatTime, ROLE_LABELS } from "@/lib/format"
import type { UserArea } from "@/lib/user-access"
import { hoursSummary } from "@/lib/schedule"

export interface AreaRow {
  id: string
  title: string
  /** One value for each column. Dates and money stay as they are, so they sort. */
  cells: (string | number)[]
  /** Only for the level "view". */
  facts: [string, string][]
  lines?: { head: string[]; rows: string[][] }
}
export interface AreaData {
  numbers: { label: string; value: string }[]
  columns: { label: string; kind?: "date" | "money" | "status" }[]
  rows: AreaRow[]
}
const money = "money" as const
const day = "date" as const
const status = "status" as const
const NOTHING: AreaData = { numbers: [], columns: [], rows: [] }

/** What a user without "edit" sees of an area, for the branches chosen in the header. */
export function useAreaData(area: UserArea): AreaData {
  const { branch } = useBranch()
  const { appointments } = useAppointments()
  const { invoices, sessionsUsed } = useClinicRecords()
  const { staff, inventory, procedures } = useClinicSetup()
  const patients = usePatients()
  return useMemo(() => {
    const monthAgo = addDays(TODAY, -29)
    switch (area) {
      case "billing": {
        const recent = inBranch(invoices, branch).filter((i) => i.date >= monthAgo)
        const sum = sumInvoices(recent)
        return {
          numbers: [{ label: "Bills in 30 days", value: formatNumber(recent.length) }, { label: "Billed", value: formatINR(sum.billed) }, { label: "Collected", value: formatINR(sum.collected) }, { label: "Due", value: formatINR(sum.pending) }],
          columns: [{ label: "Bill" }, { label: "Date", kind: day }, { label: "Patient" }, { label: "Total", kind: money }, { label: "Due", kind: money }, { label: "Status", kind: status }],
          rows: recent
            .toSorted((a, b) => b.date.localeCompare(a.date))
            .map((i) => ({
              id: i.id,
              title: i.number,
              cells: [i.number, i.date, patientName(i.patientId), i.total, i.total - i.paid, i.status],
              facts: [["Patient", patientName(i.patientId)], ["Date", formatDate(i.date)], ["Doctor", staffName(i.doctorId)], ["Branch", branchName(i.branchId)], ["Before GST", formatINR(i.subtotal)], ["GST", formatINR(i.gstAmount)], ["Discount", formatINR(i.discount)], ["Total", formatINR(i.total)], ["Paid", i.paid ? `${formatINR(i.paid)}, ${i.mode}` : "Nothing yet"]],
              lines: { head: ["Item", "Quantity", "Rate"], rows: i.items.map((x) => [x.description, String(x.qty), formatINR(x.rate)]) },
            })),
        }
      }
      case "appointments": {
        const list = inBranch(appointments, branch).filter((a) => a.date >= monthAgo)
        const past = list.filter((a) => a.date <= TODAY)
        const count = (s: string) => formatNumber(past.filter((a) => a.status === s).length)
        return {
          numbers: [{ label: "Today", value: formatNumber(list.filter((a) => a.date === TODAY).length) }, { label: "Completed in 30 days", value: count("Completed") }, { label: "Cancelled", value: count("Cancelled") }, { label: "No show", value: count("No Show") }],
          columns: [{ label: "Date", kind: day }, { label: "Time" }, { label: "Patient" }, { label: "Doctor" }, { label: "Treatment" }, { label: "Status", kind: status }],
          rows: list
            .toSorted((a, b) => Number(b.date === TODAY) - Number(a.date === TODAY) || (b.date + a.start).localeCompare(a.date + b.start))
            .map((a) => ({
              id: a.id,
              title: `${patientName(a.patientId)}, ${formatDate(a.date)}`,
              cells: [a.date, formatTime(a.start), patientName(a.patientId), staffName(a.doctorId), procedureName(a.procedureId), a.status],
              facts: [["Time", `${formatTime(a.start)} to ${formatTime(a.end)}`], ["Doctor", staffName(a.doctorId)], ["Therapist", staffName(a.therapistId)], ["Treatment", procedureName(a.procedureId)], ["Room", getRoom(a.roomId)?.name ?? "—"], ["Branch", branchName(a.branchId)], ["Booked by", a.source], ["Type", a.type]],
            })),
        }
      }
      case "patients": {
        const list = inBranch(patients, branch)
        return {
          numbers: [{ label: "Patients", value: formatNumber(list.length) }, { label: "New in 30 days", value: formatNumber(list.filter((p) => p.registeredOn >= monthAgo).length) }, { label: "Visited in 30 days", value: formatNumber(list.filter((p) => p.lastVisit >= monthAgo && p.lastVisit <= TODAY).length) }],
          columns: [{ label: "Number" }, { label: "Patient" }, { label: "Branch" }, { label: "Registered", kind: day }, { label: "Status", kind: status }],
          rows: list.map((p) => ({
            id: p.id,
            title: p.name,
            cells: [p.uhid, p.name, branchName(p.branchId), p.registeredOn, p.status],
            facts: [["Mobile", p.phone], ["Email", p.email || "Not added"], ["Age and gender", [p.age > 0 && `${p.age} years`, p.gender].filter(Boolean).join(", ")], ["Address", [p.address, p.city].filter(Boolean).join(", ") || "Not added"], ["Allergies", p.allergies], ["Visits", formatNumber(p.visits)], ["Last visit", p.lastVisit ? formatDate(p.lastVisit) : "None yet"], ["Came from", p.source]],
          })),
        }
      }
      case "packages": {
        const list = withSessionsUsed(inBranch(packages, branch), sessionsUsed)
        const running = list.filter((p) => p.validTill >= TODAY && p.usedSessions < p.totalSessions)
        return {
          numbers: [{ label: "Running", value: formatNumber(running.length) }, { label: "Sold in 30 days", value: formatNumber(list.filter((p) => p.purchasedOn >= monthAgo).length) }, { label: "Ending in 30 days", value: formatNumber(running.filter((p) => p.validTill <= addDays(TODAY, 30)).length) }],
          columns: [{ label: "Package" }, { label: "Patient" }, { label: "Branch" }, { label: "Valid till", kind: day }],
          rows: list.map((p) => ({
            id: p.id,
            title: p.name,
            cells: [p.name, patientName(p.patientId), branchName(p.branchId), p.validTill],
            facts: [["Patient", patientName(p.patientId)], ["Treatment", procedureName(p.procedureId)], ["Sessions used", `${p.usedSessions} of ${p.totalSessions}`], ["Price", formatINR(p.amount)], ["Bought on", formatDate(p.purchasedOn)], ["Valid till", formatDate(p.validTill)]],
          })),
        }
      }
      case "inventory": {
        const list = inBranch(inventory, branch)
        return {
          numbers: [{ label: "Stock value", value: formatINR(list.reduce((s, i) => s + i.stock * i.unitCost, 0)) }, { label: "Low stock", value: formatNumber(list.filter((i) => i.stock <= i.reorderLevel).length) }, { label: "Expiring in 90 days", value: formatNumber(list.filter((i) => i.stock > 0 && i.expiry && i.expiry <= addDays(TODAY, 90)).length) }],
          columns: [{ label: "Item" }, { label: "Kind" }, { label: "Branch" }, { label: "In stock" }, { label: "Nearest expiry", kind: day }],
          rows: list.map((i) => ({
            id: `${i.id} ${i.branchId}`,
            title: i.name,
            cells: [i.name, i.category, branchName(i.branchId), i.stock, i.expiry],
            facts: [["Branch", branchName(i.branchId)], ["In stock", `${formatNumber(i.stock)} ${i.unit}`], ["Order again at", formatNumber(i.reorderLevel)], ["Cost", formatINR(i.unitCost)], ["Selling price", i.price ? formatINR(i.price) : "Not sold"], ["Supplier", i.supplier]],
            lines: { head: ["Batch", "Expiry", "Quantity"], rows: i.batches.map((b) => [b.no || "—", b.expiry ? formatDate(b.expiry) : "Does not expire", formatNumber(b.qty)]) },
          })),
        }
      }
      case "staff": {
        const list = inBranch(staff, branch).filter((s) => s.role !== "super_admin")
        return {
          numbers: [{ label: "People", value: formatNumber(list.length) }, { label: "Doctors", value: formatNumber(list.filter((s) => s.role === "doctor").length) }, { label: "On leave", value: formatNumber(list.filter((s) => s.status === "On Leave").length) }],
          columns: [{ label: "Name" }, { label: "Role" }, { label: "Branch" }, { label: "Status", kind: status }],
          rows: list.map((s) => {
            const { days, time } = hoursSummary(s.hours)
            return { id: s.id, title: s.name, cells: [s.name, ROLE_LABELS[s.role], branchName(s.branchId), s.status], facts: [["Mobile", s.phone], ["Email", s.email || "Not added"], ["Speciality", s.speciality ?? "—"], ["Working hours", `${days}, ${time}`], ["Joined on", formatDate(s.joinedOn)]] }
          }),
        }
      }
      case "prices":
        return {
          numbers: [],
          columns: [{ label: "Treatment" }, { label: "Category" }, { label: "Minutes" }, { label: "Price before GST", kind: money }],
          rows: procedures.filter((p) => p.active).map((p) => ({ id: p.id, title: p.name, cells: [p.name, p.category, p.duration, priceAt(p, branch)], facts: [] })),
        }
      // These have no shorter page.
      case "notes":
      case "checks":
      case "reports":
        return NOTHING
    }
  }, [area, branch, appointments, invoices, sessionsUsed, staff, inventory, procedures, patients])
}
