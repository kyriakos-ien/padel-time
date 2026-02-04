# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

PadelTime Admin is a web dashboard for club owners and platform admins to manage padel court venues. It communicates with the same backend as the mobile app (see parent `../CLAUDE.md` for backend details).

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

**Environment:** Set `VITE_API_URL` in `.env` file (defaults to `http://localhost:3000`).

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

**Club Data Store** (`store/clubData.ts`):

```ts
getCourtsAndHours(clubId)  // Fetches + caches for 5 minutes
invalidateCache()          // Manual cache bust
```

### Styling with Tailwind

Custom theme in `tailwind.config.js`:

- Colors: primary (#2563EB), secondary (#10B981), error (#EF4444)
- Booking states: manual (green), online (blue), pending (yellow)
- Spacing: xs(4px) through xxl(48px)
- Border radius: sm(8px) through xl(24px)

Use `cn()` utility from `utils/cn.ts` for conditional class merging.

## Routes & Access

| Path             | Role       | Description              |
| ---------------- | ---------- | ------------------------ |
| `/login`         | Public     | Authentication           |
| `/invite/:token` | Public     | Accept club invitation   |
| `/onboarding`    | CLUB_OWNER | Setup wizard             |
| `/`              | CLUB_OWNER | Dashboard                |
| `/calendar`      | CLUB_OWNER | View/manage bookings     |
| `/courts`        | CLUB_OWNER | Manage court inventory   |
| `/settings`      | CLUB_OWNER | Operating hours + pricing|
| `/invite-club`   | ADMIN      | Invite new clubs         |

## API Integration

All API functions in `src/api/` use the shared Axios client (`api/client.ts`). The client:

- Adds `Authorization: Bearer <token>` header automatically
- Handles 401 by clearing storage and redirecting to login

Backend endpoints are documented in the parent `../CLAUDE.md` file under "Club Owner Endpoints" and "Admin Endpoints".
