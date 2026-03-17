# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Always use Context7 MCP when I need library/API documentation, code generation, setup or configuration steps without me having to explicitly ask.

## Project Overview

PadelTime Admin is a web dashboard for club owners and platform admins to manage padel court venues. It communicates with the same backend as the mobile app (see `../../CLAUDE.md` for backend details).

## Development Commands

```bash
# Start development server (runs on http://localhost:5173)
npm run dev

# Production build (outputs to /dist)
npm run build

# Preview production build locally
npm run preview

# Lint code
npm run lint
```

**Environment:** Set `VITE_API_URL` in `.env` file (defaults to `http://localhost:3000`). In production, `.env.production` sets it to empty so the admin uses same-origin relative URLs (served by the backend).

## Tech Stack

- **Framework**: React 19 + TypeScript
- **Build Tool**: Vite 7
- **Styling**: Tailwind CSS 3.4
- **Routing**: React Router v7
- **State**: Zustand (persisted to localStorage)
- **Data Fetching**: TanStack React Query + Axios

## Architecture

```text
src/
├── api/           # Axios client + API functions (auth, clubs, bookings, courts, settings, admin)
├── components/
│   ├── ui/        # Base components (Button, Card, Input, Select, Modal, Badge, etc.)
│   ├── layout/    # Layout, Sidebar, Header
│   ├── calendar/  # CalendarGrid, DatePicker, BookingSlot
│   ├── bookings/  # Booking popups and sidebars
│   ├── courts/    # Court form and card components
│   └── onboarding/# Multi-step setup wizard
├── pages/         # Route-level components (LoginPage, DashboardPage, CalendarPage, etc.)
├── store/         # Zustand stores (auth.ts, clubData.ts)
├── types/         # TypeScript interfaces
└── utils/         # cn() helper, date formatting, country data
```

## Key Patterns

### Authentication & Route Guards

Routes defined in `App.tsx` with guard components:

- `ProtectedRoute` - Redirects to `/login` if not authenticated
- `RequireClub` - Redirects to `/onboarding` if no club selected
- `ClubsLoader` - Auto-loads and selects first club on auth

JWT stored in localStorage and auto-injected via Axios interceptor. 401 responses trigger automatic logout.

### Zustand Stores

**Auth Store** (`store/auth.ts`):

```ts
user, token, club, clubs, isAuthenticated
setAuth(), setClub(), switchClub(), addClub(), logout()
```

**Note**: `clubData.ts` was removed — all data fetching now uses React Query hooks in `src/hooks/queries.ts` and `src/hooks/mutations.ts`.

### Styling with Tailwind

Custom theme in `tailwind.config.js`:

- Colors: primary (#2563EB), secondary (#10B981), error (#EF4444)
- Booking states: manual (green), online (blue), pending (yellow)
- Spacing: xs(4px) through xxl(48px)
- Border radius: sm(8px) through xl(24px)

Use `cn()` utility from `utils/cn.ts` for conditional class merging.

### Dropdowns / Select inputs

**Do NOT use the native `<Select>` component** (`components/ui/Select.tsx`) for new UI. Use `CustomSelect` (`components/ui/CustomSelect.tsx`) instead — it's a styled dropdown with chevron animation, click-outside-to-close, and scroll-to-selected.

Key differences from native `<Select>`:
- `onChange` receives the value string directly (not an event): `onChange={(v) => setX(v)}`
- Supports `disabled` options with optional badge text via `badgeForDisabled` callback
- Supports an optional `icon` prop (React node) shown before the selected label
- Supports `placeholder` text when disabled and no options are available

## Routes & Access

| Path              | Role              | Description              |
| ----------------- | ----------------- | ------------------------ |
| `/login`          | Public            | Authentication           |
| `/invite/:token`  | Public            | Accept club invitation   |
| `/staff-invite/:token` | Public       | Accept staff invitation  |
| `/onboarding`     | CLUB_OWNER        | Setup wizard             |
| `/`               | Owner or Staff    | Dashboard                |
| `/calendar`       | Owner or Staff    | View/manage bookings     |
| `/courts`         | Owner or Staff    | View courts              |
| `/players`        | Owner or Staff    | Manage club players      |
| `/settings`       | Owner or Staff    | Operating hours + pricing|
| `/staff`          | Owner only        | Manage staff members     |
| `/revenue`        | Owner only        | Revenue & payouts        |
| `/admin/*`        | ADMIN             | Platform admin pages     |

**Staff vs Owner**: Staff members (USER role) can log in if they're staff at a club. They see a filtered sidebar (no Staff/Revenue pages). Owners see all pages.

## API Integration

All API functions in `src/api/` use the shared Axios client (`api/client.ts`). The client:

- Adds `Authorization: Bearer <token>` header automatically
- Handles 401 by clearing storage and redirecting to login

Backend endpoints are documented in `../../CLAUDE.md` under "Club Owner Endpoints" and "Admin Endpoints".

## Email Service

Staff and club invites are sent via **Resend** (configured in backend). Environment variables:

```
RESEND_API_KEY=re_xxx
FROM_EMAIL=PadelTime <noreply@padeltime.pro>
EMAIL_LOGO_URL=https://padeltime.pro/images/logo-white.png
```

Email templates are in `../backend/src/email/email.service.ts`.

## Mobile Responsiveness

The dashboard is mobile-friendly (375px minimum width). Key patterns:

- **Sidebar**: Hamburger-toggled overlay on mobile. `Layout.tsx` manages `mobileMenuOpen` state and passes `onMenuClick` via `<Outlet context>` (`LayoutContext`). Sidebar uses `fixed inset-y-0` on mobile, `md:static` on desktop.
- **Header**: Reads `onMenuClick` from `useOutletContext()`. Shows hamburger button on `md:hidden`. Club switcher text hidden on small screens (`hidden sm:block`).
- **Admin pages with inline headers**: Import `useOutletContext` + `LayoutContext` and add the hamburger button manually (AdminClubsPage, AdminUsersPage, AdminStatsPage).
- **Tables**: Wrapped in `overflow-x-auto` with `min-w-[600px]` or `min-w-[700px]` for horizontal scroll.
- **Toolbars/filters**: Use `flex-col sm:flex-row` to stack on mobile.
- **Padding**: `p-3 sm:p-6` on all page content areas.
- **Modal**: `max-h-[90vh] flex flex-col` with scrollable content area.
- **iOS Safari**: Never use `h-screen` on fixed mobile elements (100vh includes browser chrome). Use `inset-y-0` without explicit height instead.
