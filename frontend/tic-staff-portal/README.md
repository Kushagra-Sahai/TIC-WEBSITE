# Travel Info Centre (TIC) — Standalone Staff Portal

This folder (`tic-staff-portal/`) is a **completely independent, self-contained internal management application** for **Travel Info Centre (TIC), Varanasi**. You can copy or deploy this folder on its own without any files from the public website.

## Run Standalone

```bash
cd tic-staff-portal
npm install
npm run dev
```

Opens at `http://localhost:3001/staff/login`.

## Run Tests & Build

```bash
npm test
npm run lint
npm run build
```

## Demo Login Accounts (Frontend Mock Mode Only)

No live backend, database, or real authentication server is connected. Replace `src/lib/api.ts` with your production API when ready.

| Role | Employee ID | Password | Redirect Route |
| --- | --- | --- | --- |
| Super Admin | `TIC-SA-001` | `TicAdmin@2026` | `/staff/super-admin/dashboard` |
| Admin | `TIC-AD-002` | `TicOps@2026` | `/staff/admin/dashboard` |
| Employee | `TIC-EMP-101` | `TicStaff@2026` | `/staff/employee/dashboard` |
| Fleet Manager | `TIC-EMP-102` | `TicFleet@2026` | `/staff/admin/dashboard` |
| Accounts Manager | `TIC-EMP-103` | `TicAcc@2026` | `/staff/admin/dashboard` |
| Disabled Account (Demo) | `TIC-EMP-104` | `TicStaff@2026` | Displays disabled account notice |

## Key Structure

- `src/StaffPortalApp.tsx` — portal router, auth guard & role access checks
- `src/components/` — `PortalLayout`, `PortalBrandLogo`, `PortalModal`, `StatusText`
- `src/context/PortalContext.tsx` — portal state, session handling & activity logger
- `src/lib/api.ts` — backend API integration boundary (replace for production)
- `src/lib/calculations.ts` — invoice billing (fixed / per-km / minimum-km), conflict detection, privacy snapshot & permission checks
- `src/data/mockData.ts` — clearly marked demo dataset
- `src/pages/` — login, role dashboards, bookings, customers, vehicles, drivers, enquiries, quotations, invoices, payments, packages, destinations, corporate clients, employees, permissions, calendar/trips, reports, CMS content, notifications/activity, system monitoring, profile & settings

## Invoice Privacy Safeguard

Customer-facing / printable invoices intentionally omit:
- Customer mobile number
- Driver name
- Driver mobile number
