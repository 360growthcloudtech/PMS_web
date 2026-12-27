# Skinfinity Derma — Patient Management System (POC)

UI-only proof of concept of the PMS described in `Patient_Management_System_Proposal.pdf`.
One Next.js app for the clinic, over a single, centralised (dummy) data layer. Patients use the separate `patient-app`.

```bash
npm install
npm run dev        # http://localhost:3000
```

Open `/` to sign in with a staff email (for example `vikram.malhotra@skinfinityderma.in`) and any password.

- **Password, then PIN.** A browser can keep the password but not the PIN, so everyone types the PIN too. The first time each person chooses one.
- **The super admin** gets a code by email instead of the PIN step (demo code in `lib/otp.ts`, shown on the screen).
- **After that only the PIN:** the screen locks after `LOCK_MINUTES` without work (`lib/pin.ts`), or with "Lock screen" in the menu of your name. Open forms stay as they were.
- **Forgot the PIN:** a code by email, then a new PIN.

The screens are not connected to the backend yet; the demo keeps the PINs in the browser and protects nothing.

## Portal

| Portal | Route | Signed in as | Highlights |
| --- | --- | --- | --- |
| Clinic (all staff) | `/super-admin` | Vikram Malhotra | One sign-in for everyone. Everyone sees the full menu; users see what their access allows; doctors also get their own dashboard (today and performance) and extra profile sections. Dashboard, live status board, appointment calendar by doctor/therapist/room with conflict blocking, patients (duplicate check, QR self-registration), billing with package deduction + loyalty + GST, packages, loyalty, procedures, staff, attendance, inventory, WhatsApp templates, feedback, reports, users & role-permission matrix, 50k-record migration wizard |

## Clinic check

`/super-admin/clinic-check`: every branch sends 10 photos a day of fixed places (`lib/clinic-check.ts`), and only all 10 together.
The super admin, an admin, or a user with "Edit" on this area marks each one good or not good with a note; the branch takes
only that photo again.

- **With the phone:** "Take with phone" shows a code. The phone opens `/phone/clinic-check`, takes the photos with its camera and
  submits them; they then appear on the computer. A code works for one phone, 10 minutes to scan and 60 to submit.
- **Written on every photo:** date, time, location and branch.
- **Only today:** the date the camera wrote into the file is read. An older photo, or one without a date (WhatsApp, screenshots), is refused.
- **Only at the clinic:** when "Map location" is set for the branch, a phone photo must be taken within `MAX_AWAY` metres of it.
  An uploaded photo has no location; it is marked as uploaded.
- **Location needs https.** Over plain http in the same Wi-Fi the phone can take photos, but gives no location.

The photos pass from the phone to the computer through the memory of the Next.js server (`lib/server/phone-checks.ts`), so this
works with one server, not on serverless hosting with many. The portal keeps them for the session only. The backend takes over
both, and must check date and location again.

## User management

Only the super admin sees this part of the menu.

- **Users** (`/super-admin/clinic-users`): add a user, choose the zones or branches they look after, and give a role.
- **User roles** (`/super-admin/user-roles`): ready-made access. Each area has a level: no access, numbers, list, details or edit.

A user sees only their own branches, and as much of each page as the level allows. The areas and levels are in
`lib/user-access.ts`, the in-memory store in `components/use-clinic-users.ts`. The backend must check both again.

Use the branch switcher in the header to change branch or view "All branches", and ⌘K / Ctrl+K to search patients and pages.

## Structure

```
lib/data/          Centralised dummy data — the only place to swap in real APIs
  master.ts        branches, staff, procedures, rooms, inventory, WhatsApp templates
  generated.ts     seeded patients, appointments, invoices, packages, loyalty, clinical records…
  index.ts         lookups, selectors and report aggregates used by every page
lib/types.ts       domain model
lib/navigation.ts  sidebar config
components/
  modules/         page-level modules (admin = clinic operations, doctor = doctor dashboard, shared patient chart)
  shell/           sidebar + header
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
