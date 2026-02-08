# PadelTime Admin - Staff Engineer Code Review

**Date:** February 5, 2026 (Updated)
**Reviewer:** Claude (Staff Engineer Review)
**Scope:** Full codebase review of `/admin/src/` + backend surface area
**Codebase:** ~75 files, React 19 + TypeScript + Vite 7 + Tailwind CSS + TanStack React Query v5

---

## Executive Summary

The admin panel has matured significantly since the initial review. The migration to React Query eliminated an entire category of bugs (stale closures, manual cache management, missing abort controllers). The component decomposition is solid, and the testing foundation is now in place. All build errors have been resolved, the timezone bug has been fixed, and several other bugs have been addressed. The remaining work is production-readiness improvements (recommendations below).

**Overall Grade: A-** — Clean build, solid architecture, 104 tests passing. Recommendations below are for production hardening.

---

## Build Errors — All Resolved

All 5 build errors have been fixed. `npm run build` now succeeds with 0 TypeScript errors.

| ID | File | Issue | Fix |
|----|------|-------|-----|
| BE-1 | `BookingPopup.tsx:22` | `useRef()` missing initial value (React 19) | Added `null` initial value |
| BE-2 | `InviteClubPage.tsx:58` | Unused `err` variable | Changed `(err)` to `()` |
| BE-3 | `InviteClubPage.tsx:221` | `Country` object passed where `string` expected | Extract `country.code` |
| BE-4 | `SetupPage.tsx:13` | Unused `SportType` import | Removed from import |
| BE-5 | `SetupPage.tsx:264` | `onSkip` prop not in `PricingStepProps` | Added optional `onSkip` prop + "Skip for now" button |

---

## Bugs — All Resolved

All 5 bugs have been fixed and verified.

| ID | Severity | File(s) | Issue | Fix |
|----|----------|---------|-------|-----|
| BUG-1 | High | `booking.ts`, `useBookingActions.ts`, `BookingSidebar.tsx` | `toISOString().split('T')[0]` shifts timezone to UTC | Replaced with `formatDate()` (date-fns, timezone-safe) |
| BUG-2 | High | `CalendarPage.tsx:25` | Same `toISOString()` timezone bug in URL params | Replaced with `formatDate()` |
| BUG-3 | Medium | `BookingSidebar.tsx:66-68` | Form fields not reset on reopen; render-time state update | Added `useEffect` keyed on `isOpen` that resets all form state |
| BUG-4 | Medium | `App.tsx:79` | ClubsLoader re-fetches on every render (deps include values set inside effect) | Added `fetchedRef` to prevent re-fetching; ref resets on logout |
| BUG-5 | Low | `PlayerPickerModal.tsx:59-64` | Redundant API call on modal open | Inlined fetch with cancellation pattern; stale results ignored |

---

## Recommendations

### R-1. Move Remaining API Calls to React Query (High Value)
**Files:** `src/hooks/useBookingActions.ts`, `src/pages/LoginPage.tsx`, `src/pages/DashboardPage.tsx:24-38`
**Issue:** Some mutations and data fetches still use raw `async/await` with manual state management instead of `useMutation`. The `useBookingActions` hook duplicates what `useCreateBooking`, `useCancelBooking`, and `useMoveBooking` in `mutations.ts` already do. The `handleResendInvite` in DashboardPage does manual loading state.
**Recommendation:** Delete `useBookingActions.ts` and use the existing mutation hooks in `CalendarPage`. This removes ~80 lines and ensures consistent cache invalidation.

### R-2. Add Error Boundaries Per Route (Medium)
**File:** `src/App.tsx`
**Issue:** There's one `ErrorBoundary` wrapping the entire app. If a single page throws during render, the entire app shows the error screen. The user must reload to recover.
**Recommendation:** Wrap each `<Route>` element (or the `<Layout>` outlet) with a secondary `ErrorBoundary` that catches page-level errors while keeping the sidebar and navigation functional.

### R-3. Pricing Save Should Be a Backend Transaction (High)
**File:** `src/components/settings/PricingSettings.tsx:346-412`
**Issue:** Saving pricing first deletes all existing rules, then creates new ones one-by-one in a loop. If any create fails mid-way, the club is left with partial pricing. The rollback mechanism (re-creating old rules) is best-effort but not atomic.
**Recommendation:** Add a backend endpoint like `PUT /club-owner/clubs/:id/pricing-rules` that accepts all rules and replaces them in a single database transaction.

### R-4. Add Loading Skeletons (Low)
**Multiple files**
**Issue:** All loading states show plain "Loading..." text. Replace with skeleton UI for a more polished feel, especially on DashboardPage (stat cards) and CalendarPage (grid).

### R-5. Add `refetchOnWindowFocus` for Volatile Data (Medium)
**File:** `src/hooks/queries.ts`
**Issue:** The `VOLATILE_CACHE` config (30s stale time) doesn't set `refetchOnWindowFocus: true`. If a user switches to another tab for 5 minutes and comes back, they see stale bookings until they manually navigate.
**Recommendation:** Add `refetchOnWindowFocus: true` to `VOLATILE_CACHE` (bookings, dashboard stats).

### ~~R-6. Consolidate Date Formatting — Ban `toISOString().split('T')[0]`~~ DONE
All instances of `toISOString().split('T')[0]` have been replaced with `formatDate()` across the codebase (`booking.ts`, `CalendarPage.tsx`, `useBookingActions.ts`, `BookingSidebar.tsx`). Consider adding an ESLint rule to prevent regression.

### R-7. BookingPopup Should Use Modal Component (Low)
**File:** `src/components/bookings/BookingPopup.tsx`
**Issue:** BookingPopup implements its own overlay + centered dialog + click-outside-to-close, duplicating what Modal already provides (including focus trap, Escape key, aria attributes). Same issue with `PlayerPickerModal` and `BookingSidebar`.
**Recommendation:** Refactor to use the shared Modal component for accessibility and consistency.

### R-8. Add Rate Limiting Awareness on Frontend (Low)
**Issue:** No frontend protection against rapid-fire button clicks on mutation-triggering buttons (create booking, save settings, delete court, etc.). While some buttons have `loading` states that disable them, others (like "Copy to all days" in pricing) don't.
**Recommendation:** Ensure all mutation-triggering buttons are disabled while their mutation is pending.

### R-9. Error Tracking / Monitoring (High for Production)
**Issue:** Errors are displayed to users via toasts but never logged to an external service. When a user reports "it didn't work," there's no telemetry to investigate.
**Recommendation:** Add Sentry (or similar) error tracking. The `ErrorBoundary` component should report to it, and API errors in the Axios interceptor should log context.

### ~~R-10. Add `onSkip` to `PricingStepProps` Type~~ DONE
`onSkip` has been added as an optional prop to `PricingStepProps`. A "Skip for now" button renders when the prop is provided.

---

## What's Done Well

### Architecture
- **React Query adoption** is thorough — 15+ query hooks with 3-tier caching (static/volatile/admin). This is the right pattern.
- **Zustand + persist middleware** for auth — minimal, correct, no boilerplate.
- **Route guards** (`ProtectedRoute`, `RequireClub`, `ClubsLoader`) — clean separation of concerns.
- **QueryClient wired to auth store** via `setQueryClientRef` — logout/club-switch correctly clears all cached data.

### Code Quality
- **Zod validation** on all backend endpoints — input is validated before hitting the service layer.
- **Consistent error handling** — `asyncHandler` + custom error classes (`BadRequestError`, `NotFoundError`, etc.) produce uniform error responses.
- **Toast notification system** — centralized via Zustand store, no prop drilling.
- **Modal component** — proper focus trap, Escape key, aria attributes, scroll lock.
- **Vitest test suite** — 104 tests across 6 files covering pure logic (pricing, booking, validation, dates, auth store, API client). Good foundation to build on.

### Patterns
- **Extracted pure functions** for testability (`src/utils/pricing.ts`, `src/utils/booking.ts`).
- **Debounced search** across admin pages and player picker.
- **URL sync** on CalendarPage — date persists in search params.
- **Keyboard navigation** on calendar (`useCalendarKeyboard` hook).
- **Pricing rule specificity** — "most specific rule wins" sorting in `pricing.service.ts`.

---

## Security Checklist (Updated)

| Check | Status | Notes |
|-------|--------|-------|
| XSS protection | OK | React escapes by default; no `dangerouslySetInnerHTML` usage found |
| JWT storage | Risk | localStorage is accessible to XSS. httpOnly cookies require backend changes |
| CSRF protection | N/A | JWT-based auth, no cookie-based sessions |
| Input validation (frontend) | OK | Email, phone, coordinates validated; Zod on backend |
| Input validation (backend) | OK | Zod schemas on all controller endpoints |
| Role-based access (frontend) | OK | Route guards + admin checks; `USE_DUMMY_DATA` gated behind dev env |
| Role-based access (backend) | OK | `requireClubAccess` middleware; owner vs staff permissions |
| SQL injection | OK | Using Supabase client (parameterized queries) |
| Rate limiting | Missing | No rate limiting on auth or API endpoints |
| Sensitive data in logs | OK | No tokens or passwords logged |
| Dependency audit | Not checked | Run `npm audit` before launch |

---

## Test Coverage Summary

| File | Tests | Coverage Area |
|------|-------|--------------|
| `src/utils/pricing.test.ts` | 24 | createDefaultPeriods, validateDayCoverage, checkOverlaps |
| `src/utils/booking.test.ts` | 18 | generateTimeOptions, isTimeSlotBooked |
| `src/utils/validation.test.ts` | 29 | Email, phone, password strength, coordinates |
| `src/utils/date.test.ts` | 20 | formatDate, generateTimeSlots, getSlotPosition, parseTimeToHour |
| `src/store/auth.test.ts` | 8 | Zustand auth store: setAuth, logout, switchClub, persistence |
| `src/api/client.test.ts` | 5 | Auth integration: token injection, 401 behavior |
| **Total** | **104** | |

### Recommended Next Tests
1. **Component tests** — BookingSidebar form submission, CalendarGrid rendering
2. **Integration tests** — Login flow (mock API), onboarding wizard
3. **Edge case tests** — timezone boundary dates in booking utils, pricing with zero-hour ranges

---

## Changes Since Last Review (Feb 5, 2026)

| Change | Impact |
|--------|--------|
| **Build errors fixed (5)** | `npm run build` now passes with 0 TS errors |
| **Timezone bug fixed** | All `toISOString().split('T')[0]` → `formatDate()` |
| **BookingSidebar form reset** | Form state resets properly on reopen via `useEffect` |
| **ClubsLoader re-fetch fixed** | Added `fetchedRef` to prevent infinite effect loop |
| **PlayerPickerModal race condition** | Inlined fetch with cancellation pattern |
| **PricingStep `onSkip` prop** | Added optional prop + "Skip for now" button |
| Vitest + testing-library configured | 104 tests across 6 files |
| Pure functions extracted to `src/utils/pricing.ts` | Testable, reusable pricing logic |
| Pure functions extracted to `src/utils/booking.ts` | Testable, reusable booking conflict logic |
| `PricingSettings.tsx` imports from `utils/pricing` | Removed ~120 lines of inline code |
| `BookingSidebar.tsx` imports from `utils/booking` | Removed ~45 lines of inline code |
| React Query adoption (all pages) | Eliminated manual useState/useEffect data fetching |
| `src/hooks/queries.ts` (15+ hooks) | Centralized data fetching with caching |
| `src/hooks/mutations.ts` (15+ hooks) | Centralized mutations with auto-invalidation |
| `src/store/clubData.ts` deleted | Replaced entirely by React Query |
| Club Players feature added | Full CRUD, CSV import, event integration |
| SettingsPage split into 3 sub-components | 1075 → 155 lines |
| PricingStep split into 4 sub-files | 749 → ~150 lines |
| Calendar keyboard navigation | Arrow keys, `t` for today, `n` for new booking |

---

## Previous Fixes (Still In Effect)

All critical (C1-C4), high (H1-H4), and medium (M1-M6) issues from the original review have been resolved. See the git history for details. Key fixes:
- `USE_DUMMY_DATA` gated behind `import.meta.env.DEV`
- Token storage consolidated to Zustand persist
- 401 interceptor uses store logout + toast (no hard redirect)
- Pricing save has rollback mechanism
- Modal has focus trap + escape key + aria attributes
- Search debouncing on all admin pages
- `window.confirm` replaced with Modal dialogs
- Clipboard operations wrapped in try-catch
