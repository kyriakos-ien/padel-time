# PadelTime Admin - Staff Engineer Code Review

**Date:** February 5, 2026 (Updated)
**Reviewer:** Claude (Staff Engineer Review)
**Scope:** Full codebase review of `/admin/src/` + backend surface area
**Codebase:** ~75 files, React 19 + TypeScript + Vite 7 + Tailwind CSS + TanStack React Query v5

---

## Executive Summary

The admin panel has matured significantly since the initial review. The migration to React Query eliminated an entire category of bugs (stale closures, manual cache management, missing abort controllers). The component decomposition is solid, and the testing foundation is now in place. However, there are **5 build-breaking TypeScript errors**, a timezone-sensitive bug in booking logic, and several production-readiness gaps that need attention.

**Overall Grade: B+** — Solid architecture with good patterns. Needs build fixes and the items below before production.

---

## Current Build Errors (Must Fix)

These 5 errors prevent `npm run build` from succeeding. They don't affect `npm run dev` (Vite skips type checking) but will block CI/CD.

### BE-1. BookingPopup: Missing Required Argument
**File:** `src/components/bookings/BookingPopup.tsx:22`
**Error:** `Expected 1 arguments, but got 0` — likely a function call missing its parameter.

### BE-2. InviteClubPage: Unused Variable
**File:** `src/pages/InviteClubPage.tsx:58`
**Error:** `'err' is declared but its value is never read` — change `catch (err)` to `catch`.

### BE-3. InviteClubPage: Type Mismatch
**File:** `src/pages/InviteClubPage.tsx:221`
**Error:** `Argument of type 'Country' is not assignable to parameter of type 'string | number'` — a country object is being passed where a string is expected.

### BE-4. SetupPage: Unused Import
**File:** `src/pages/SetupPage.tsx:13`
**Error:** `'SportType' is declared but never used` — remove the unused import.

### BE-5. SetupPage: PricingStep Missing `onSkip` Prop
**File:** `src/pages/SetupPage.tsx:264`
**Error:** `Property 'onSkip' does not exist on type PricingStepProps` — SetupPage passes an `onSkip` prop that PricingStep doesn't accept. Either add `onSkip` to PricingStepProps or remove it from the call site.

---

## Bugs

### BUG-1. Timezone Bug in Booking Date Comparison (High)
**Files:** `src/utils/booking.ts:16`, `src/hooks/useBookingActions.ts:68`
**Bug:** `selectedDate.toISOString().split('T')[0]` converts to UTC before extracting the date. For users in UTC+ timezones, bookings near midnight will produce the wrong date string (e.g., 11pm Athens local = previous day in UTC).
**Impact:** Bookings created late at night may use the wrong date, causing phantom "no conflict" results and double-bookings.
**Fix:** Use `formatDate()` from `src/utils/date.ts` (which uses `date-fns` and doesn't shift timezones) instead of `toISOString().split('T')[0]`.

### BUG-2. `formatDateParam` in CalendarPage Has Same Timezone Bug (High)
**File:** `src/pages/CalendarPage.tsx:25`
**Bug:** `formatDateParam` uses `date.toISOString().split('T')[0]` — same UTC shift issue. The URL date param and the API request date will be wrong for late-night users.
**Fix:** Replace with `formatDate(date)` from utils.

### BUG-3. BookingSidebar State Not Reset on Reopen (Medium)
**File:** `src/components/bookings/BookingSidebar.tsx:66-68`
**Bug:** `if (selectedCourtId && courtId !== selectedCourtId) { setCourtId(selectedCourtId); }` is a state update during render (not in an effect). React 19 allows this but it's a subtle source of bugs — the form fields (`customerName`, `customerPhone`, `notes`, `error`) are never reset when the sidebar reopens, so stale data from a previous booking attempt persists.
**Fix:** Add a `useEffect` keyed on `isOpen` that resets the form state.

### BUG-4. ClubsLoader Re-fetches on Every Render (Medium)
**File:** `src/App.tsx:79`
**Bug:** The `useEffect` dependency array includes `clubs.length` and `club`, which change when `setClubs` and `setClub` are called inside the effect itself. This creates a potential infinite loop (mitigated by the `finally` setting `clubsLoaded`, but still triggers 2 unnecessary re-renders on mount).
**Fix:** Use a ref to track if clubs have been fetched, or use React Query for this fetch.

### BUG-5. PlayerPickerModal Resets Search on Every Open (Low)
**File:** `src/components/players/PlayerPickerModal.tsx:59-64`
**Bug:** The "reset on open" effect also triggers `loadPlayers` with empty search, but the debounce effect will fire 300ms later with the old empty value, causing a redundant API call.
**Impact:** Minor — just an extra network request.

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

### R-6. Consolidate Date Formatting — Ban `toISOString().split('T')[0]` (High)
**Multiple files**
**Issue:** The codebase has two patterns for getting a date string: `formatDate()` (correct, timezone-safe) and `toISOString().split('T')[0]` (buggy, UTC-shifted). The latter appears in `BookingSidebar`, `useBookingActions`, `CalendarPage`, and `booking.ts`.
**Recommendation:** Replace all `toISOString().split('T')[0]` with `formatDate()` and add an ESLint rule or code comment to prevent regression.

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

### R-10. Add `onUpdate` to `PricingStepProps` Type (Quick Fix)
**File:** `src/components/onboarding/PricingStep.tsx:17-23`
**Issue:** The `onUpdate` prop takes `(data: OnboardingPricing) => void` but the component is called with `Dispatch<SetStateAction<OnboardingPricing>>` from SetupPage. These are compatible at runtime but the `onSkip` prop mismatch (BE-5) suggests the interface has drifted.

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
