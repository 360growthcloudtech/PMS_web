# Skinfinity Derma — Patient Management System (POC)

UI-only proof of concept of the PMS described in `Patient_Management_System_Proposal.pdf`.
One Next.js app serves three portals over a single, centralised (dummy) data layer.

```bash
npm install
npm run dev        # http://localhost:3000
```

Open `/` to sign in with a staff email (for example `vikram.malhotra@skinfinityderma.in`) and any password, or with the demo PIN `1234`. Patients sign in at `/login/patient`.

## Portals

| Portal | Route | Signed in as | Highlights |
| --- | --- | --- | --- |
| Patient | `/patient` | Ananya Sharma | Online booking with live slot availability, records (prescriptions, photos, diet charts, consents), bills & packages, loyalty card, feedback → Google review |
| Doctor | `/doctor` | Dr. Meera Kapoor | Today view with "now seeing" + quick notes, live queue, schedule (day/week/month), patient charts, prescription builder, performance |
| Clinic (all staff) | `/super-admin` | Vikram Malhotra | One sign-in for everyone. Everyone sees the full menu; doctors also get their own dashboard (today and performance) and extra profile sections. Dashboard, live status board, appointment calendar by doctor/therapist/room with conflict blocking, patients (duplicate check, QR self-registration), billing with package deduction + loyalty + GST, packages, loyalty, procedures, staff, attendance, inventory, WhatsApp templates, feedback, reports, users & role-permission matrix, 50k-record migration wizard |

Use the branch switcher in the header to change branch or view "All branches", and ⌘K / Ctrl+K to search patients and pages.

## Structure

```
lib/data/          Centralised dummy data — the only place to swap in real APIs
  master.ts        branches, staff, procedures, rooms, inventory, WhatsApp templates
  generated.ts     seeded patients, appointments, invoices, packages, loyalty, clinical records…
  index.ts         lookups, selectors and report aggregates used by every portal
lib/types.ts       domain model
lib/navigation.ts  sidebar config for all three portals
components/
  modules/         page-level modules (admin = Super Admin operations, doctor, patient, super-admin, shared patient chart)
  shell/           sidebar + header shared by all portals
  data-grid.tsx    AG Grid Community wrapper themed with the shadcn tokens (light/dark)
  appointment-store.tsx  in-session state so bookings/status changes show across screens
  ui/              shadcn/ui components
app/               thin route files
```

## Notes

- All data is generated deterministically (seeded PRNG, fixed "today" of 12 Oct 2026, 12:30 PM) so server and client renders match and Cache Components prerendering stays valid.
- Changes (new bookings, status updates, notes) live in memory for the session only.
- CSV export uses AG Grid Community; Excel/PDF buttons are placeholders for server-side export (AG Grid's Excel export is an Enterprise feature).
- Stack: Next.js 16 (App Router, Cache Components), React 19, Tailwind CSS 4, shadcn/ui (Radix), AG Grid Community 36, Recharts.
