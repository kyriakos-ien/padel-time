# CLAUDE.md

This file provides guidance to Claude Code when working with this repository.

> **Quick Reference**: For detailed documentation, see the canonical docs:
> - [PRD.md](PRD.md) - Product requirements and scope
> - [APP_FLOW.md](APP_FLOW.md) - User navigation paths
> - [TECH_STACK.md](TECH_STACK.md) - All dependencies with versions
> - [FRONTEND_GUIDELINES.md](FRONTEND_GUIDELINES.md) - Design system
> - [BACKEND_STRUCTURE.md](BACKEND_STRUCTURE.md) - API and database schema
> - [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) - Build sequence and status
> - [progress.txt](progress.txt) - Current session status (update after each task!)

---

## Project Summary

**PadelTime** - Mobile app for padel players and club owners in Europe.

| Aspect | Details |
|--------|---------|
| Target | Competitive padel players |
| MVP Goal | 1 real club with 10 bookings |
| Business | Platform fee (10%) + club subscription + freemium |
| Status | MVP in progress, admin dashboard next priority |

---

## Development Commands

```bash
# Mobile App
cd mobile
npx expo start           # Start dev server
npx tsc --noEmit --skipLibCheck  # Type check

# Admin Dashboard
cd server/admin
npm run dev              # Start dev server (http://localhost:5173)
npm run build            # Production build

# Backend
cd server/backend
npm run dev              # Start dev server
npm test                 # Run tests
npx tsc --noEmit         # Type check
```

---

## Key Patterns

### Mobile App
- **Theme**: Always import from `../../constants/theme` (colors, spacing, typography, borderRadius)
- **Screens**: Use `SafeAreaView` wrapper with consistent header
- **Modals**: `slide_from_bottom` animation, vertical gesture dismiss
- **API calls**: Use service functions from `src/services/api/`
- **State**: Context API (Auth, User, Bookings, Events, Location)

### Backend
- **Error handling**: Use error classes from `utils/errors.ts` (BadRequestError, etc.)
- **Auth**: JWT in `Authorization: Bearer <token>` header
- **Validation**: Zod schemas for all request bodies
- **Pricing**: Most specific rule wins (court+weekday > court > weekday > any)
- **Payments**: 10-minute hold on slots, webhook confirms booking

---

## File Structure

```
mobile/
├── src/
│   ├── components/      # Button, Card, Badge, Input, Avatar, Section
│   ├── constants/       # theme.ts (colors, spacing, typography)
│   ├── contexts/        # AuthContext, UserContext, BookingsContext, etc.
│   ├── navigation/      # AppNavigator, PlayerTabNavigator, CourtOwnerTabNavigator
│   ├── screens/         # onboarding/, player/, courtOwner/
│   ├── services/api/    # client.ts, auth.ts, bookings.ts, events.ts, etc.
│   └── hooks/           # useApi.ts
├── assets/              # App icons, splash screens
├── App.tsx              # Entry point
└── package.json

server/
├── admin/
│   ├── src/             # React 19 + Vite dashboard
│   └── package.json
├── backend/
│   ├── src/
│   │   ├── admin/       # Superadmin endpoints
│   │   ├── auth/        # Phone/Apple/Google/Email auth
│   │   ├── bookings/    # Private booking service
│   │   ├── club-owner/  # Club management
│   │   ├── events/      # Public games
│   │   ├── payments/    # Stripe, pricing, webhooks
│   │   ├── middleware/  # auth.middleware, club-access.middleware
│   │   └── types/       # database.ts (all types and enums)
│   ├── migrations/      # SQL migrations
│   └── sql/             # Core schema
├── Dockerfile           # Multi-stage build (admin + backend)
└── fly.toml             # Fly.io deployment config
```

---

## Database Enums (Quick Reference)

| Enum | Values |
|------|--------|
| UserRole | USER, CLUB_OWNER, ADMIN |
| BookingType | PRIVATE, PUBLIC_EVENT, MANUAL |
| BookingStatus | PENDING_PAYMENT, CONFIRMED, CANCELLED, EXPIRED, REFUNDED |
| SlotStatus | AVAILABLE, HELD, RESERVED_PUBLIC, BOOKED, BLOCKED |
| EventStatus | OPEN, FULL, CONFIRMED, EXPIRED, CANCELLED |

---

## Staff vs Owner Permissions

| Action | Owner | Staff |
|--------|-------|-------|
| Manage bookings/pricing/hours | ✅ | ✅ |
| Add/delete courts | ✅ | ❌ |
| View revenue/payouts | ✅ | ❌ |
| Manage staff | ✅ | ❌ |

---

## Common Gotchas

1. **Slot locking**: Always use `lock_slot_for_booking()` RPC for atomic booking
2. **Public games**: Price must be divisible by 4 (split between 4 players)
3. **Skill matching**: Events use level ±1 (e.g., level 5 can join levels 4-6)
4. **Gender balance**: Mixed games allow max 2 per gender
5. **Refunds**: Only if >24h before start time
6. **Webhooks**: Check `stripe_webhook_events` for idempotency
7. **Trust score**: 0-10 range, used to reduce no-shows

---

## MVP Scope

**In Scope:**
- Court discovery & booking
- Public games (4-player split)
- Club owner management

**Out of Scope (MVP):**
- Chat/messaging
- Tournaments
- Friend system
- Rankings (needs design, deferred)

---

## Remember

After completing any task, update [progress.txt](progress.txt) with:
- What was built
- What's working
- What's broken/blocked
- Next steps

This enables session continuity.

Always use Context7 MCP when I need library/API documentation, code generation, setup or configuration steps without me having to explicitly ask.

This is a PadelTime project: a padel/tennis court booking platform with a React Native (Expo) mobile app frontend (TypeScript) and a Node.js backend with PostgreSQL/PostGIS. The admin dashboard is a separate React/TypeScript web app.

Always check that database migrations are up to date before debugging data-related errors. Run `ls backend/migrations/` and compare against what's been applied. Unapplied migrations are a common root cause of crashes.
After making multi-file changes, verify the app compiles cleanly before reporting completion. For the admin dashboard: `cd admin && npm run build`. For the backend: `cd backend && npm run build`. For the mobile app: `cd mobile && npx expo export`.

When fixing UI bugs on Safari/iOS, test multiple approaches before reporting success. Safari has unique behavior with safe areas, viewport units, and background colors. Previous fixes required 3 attempts (e.g., safe area white background fix).

When implementing new features, always check for existing patterns in the codebase first. Use named exports consistently (not default exports) to match the existing convention — mixing caused a white-page crash.
