# PadelTime Admin - Staff Engineer Code Review

**Date:** February 5, 2026
**Reviewer:** Claude (Staff Engineer Review)
**Scope:** Full codebase review of `/admin/src/`
**Codebase:** ~65 files, React 19 + TypeScript + Vite 7 + Tailwind CSS

---

## Executive Summary

The admin panel is well-structured with clean component architecture, proper routing guards, and good use of Zustand for state management. However, there are **critical reliability issues** that must be addressed before production: silent error swallowing with mock data fallbacks, hardcoded dummy data flags, a missing Escape key handler on the Modal, redundant localStorage writes that bypass the store, and unhandled clipboard API errors.

**Overall Grade: B-** — Solid foundation, needs hardening for production.

---

## Bugs Fixed in This Review

The following bugs were fixed as part of this review:

### 1. Modal: Missing Escape Key Handler
**File:** `src/components/ui/Modal.tsx`
**Severity:** Medium
**Fix:** Added `keydown` event listener for Escape key that calls `onClose()`. Properly cleaned up on unmount.

### 2. InviteAcceptPage: Redundant localStorage Writes
**File:** `src/pages/InviteAcceptPage.tsx:95-96`
**Severity:** Medium
**Bug:** `localStorage.setItem('token', ...)` and `localStorage.setItem('user', ...)` were called directly, duplicating what `setAuth()` already does in the Zustand store. The `user` key was never read by the app — it was dead storage. The `token` key was redundant since `setAuth()` already persists it.
**Fix:** Removed both direct `localStorage` calls; the store handles persistence.

### 3. DashboardPage: Unhandled Clipboard API Error
**File:** `src/pages/DashboardPage.tsx:72-74`
**Severity:** Low-Medium
**Bug:** `navigator.clipboard.writeText()` can throw if permission is denied or the API isn't available (e.g., non-HTTPS, Firefox restrictions). Uncaught rejection would crash the handler.
**Fix:** Wrapped in try-catch with graceful fallback toast message.

### 4. CalendarPage: Silent Mock Data Fallbacks (×4 catch blocks)
**File:** `src/pages/CalendarPage.tsx`
**Severity:** Critical
**Bug:** All four API error handlers (`loadClubData`, `loadBookings`, `handleCreateBooking`, `handleCancelBooking`, `handleMoveBooking`) silently swallowed errors and fell back to hardcoded mock data or local state mutations, giving users the false impression that operations succeeded.
**Fix:** Replaced all mock fallbacks with `toast.error()` calls. Users now see clear error messages when API calls fail.

### 5. DashboardPage: Silent Mock Data Fallback
**File:** `src/pages/DashboardPage.tsx:41-51`
**Severity:** High
**Bug:** `loadStats` catch block silently replaced real stats with hardcoded fake numbers (12 bookings today, 75% utilization, etc.). A club owner would see fabricated metrics with no indication of failure.
**Fix:** Replaced with `toast.error('Failed to load dashboard stats')`.

### 6. CourtsPage: Silent Mock Data Fallbacks (×4 catch blocks)
**File:** `src/pages/CourtsPage.tsx`
**Severity:** High
**Bug:** Same pattern — load, create, update, and delete operations all fell back to mock data or local mutations on error, showing success toasts for operations that actually failed.
**Fix:** Replaced all mock fallbacks with `toast.error()` calls.

### 7. RevenuePage: Permission Check Bypassed by Dummy Flag
**File:** `src/pages/RevenuePage.tsx:238`
**Severity:** High (Security)
**Bug:** `const isOwner = USE_DUMMY_DATA || user?.role === 'ADMIN' || ...` — The `USE_DUMMY_DATA = true` flag short-circuited the owner check, so any authenticated user (including staff) could see revenue data.
**Fix:** Removed `USE_DUMMY_DATA` from the `isOwner` expression.

### 8. index.html: Generic Page Title
**File:** `index.html:7`
**Severity:** Low
**Bug:** `<title>admin</title>` — unprofessional and unhelpful in browser tabs.
**Fix:** Changed to `<title>PadelTime Admin</title>`.

---

## Remaining Issues (Not Fixed)

### Critical

#### C1. `USE_DUMMY_DATA = true` Still Active in 3 Pages
**Files:** `RevenuePage.tsx:33`, `AdminUsersPage.tsx:15`, `AdminClubsPage.tsx:12`, `AdminStatsPage.tsx:9`
**Impact:** These pages render completely fabricated data. Revenue charts show random numbers, user lists show generated names, club lists show fake entries.
**Recommendation:** Remove the flag entirely or gate it behind `import.meta.env.DEV` so it's never active in production builds:
```ts
const USE_DUMMY_DATA = import.meta.env.DEV && !import.meta.env.VITE_API_URL;
```

#### C2. Auth Token Stored in localStorage (XSS Vulnerability)
**File:** `src/api/client.ts:15`, `src/store/auth.ts:28`
**Impact:** If any XSS vulnerability exists (e.g., unsanitized user-provided HTML in descriptions), an attacker can steal the JWT from localStorage. This is a known risk with SPAs.
**Recommendation:** Use `httpOnly` cookies for token storage (requires backend changes) or implement Content Security Policy headers. At minimum, ensure all user-generated content is sanitized before rendering.

#### C3. 401 Interceptor Uses `window.location.href` — Loses App State
**File:** `src/api/client.ts:31`
**Impact:** On token expiry, the interceptor does a hard page redirect (`window.location.href = '/login'`), destroying all in-memory state. If the user had unsaved changes (e.g., pricing rules), they're lost without warning.
**Recommendation:** Use the Zustand `logout()` function and React Router's `navigate()` instead. Show a "Session expired" toast so the user understands what happened.

#### C4. Race Condition in SettingsPage Pricing Save
**File:** `src/pages/SettingsPage.tsx` (pricing save handler)
**Impact:** The save handler deletes all existing pricing rules then creates new ones sequentially. If a network error occurs mid-operation, the club ends up with partial pricing rules. There's no transaction or rollback.
**Recommendation:** Either implement a batch update endpoint on the backend (`PUT /pricing-rules` with the full set) or add a rollback mechanism that restores old rules on failure.

---

### High Priority

#### H1. No AbortController on Async Effects
**Files:** `DashboardPage.tsx`, `CalendarPage.tsx`, `CourtsPage.tsx`, `SettingsPage.tsx`, `StaffPage.tsx`
**Impact:** If a user navigates away before an API call completes, React may attempt to set state on an unmounted component. While React 18+ suppresses the warning, the unnecessary state update still fires.
**Recommendation:** Add `AbortController` to data-fetching effects:
```ts
useEffect(() => {
  const controller = new AbortController();
  loadData(controller.signal);
  return () => controller.abort();
}, [dep]);
```

#### H2. No Search Debouncing on Admin Pages
**Files:** `AdminUsersPage.tsx:251`, `AdminClubsPage.tsx:175`
**Impact:** Every keystroke triggers `setSearch` → `useEffect` → API call. Typing "maria" fires 5 requests, wasting bandwidth and potentially causing race conditions where an older response arrives after a newer one.
**Recommendation:** Add a `useDebounce` hook (or use a 300ms timeout) before triggering the search.

#### H3. `parseFloat`/`parseInt` Without NaN Check
**File:** `AdminUsersPage.tsx:175-176`
```ts
level: editForm.level ? parseInt(editForm.level) : null,
trust_score: parseFloat(editForm.trust_score),
```
**Impact:** If `trust_score` is empty or invalid text, `parseFloat` returns `NaN` which gets sent to the API.
**Recommendation:** Add validation before submission:
```ts
const score = parseFloat(editForm.trust_score);
if (isNaN(score) || score < 0 || score > 10) {
  toast.error('Trust score must be between 0 and 10');
  return;
}
```

#### H4. LoginPage: Token Stored Before Auth State Set
**File:** `src/pages/LoginPage.tsx:34`
**Impact:** `localStorage.setItem('token', token)` is called before `setAuth()`. If `getClubs()` throws (line 37), the token remains in localStorage but auth state is never set — creating a limbo state where the API client sends an auth header but the app shows the login page.
**Recommendation:** Clean up the token in the catch block, or set it only after all operations succeed.

---

### Medium Priority

#### M1. SettingsPage is 1000+ Lines
**File:** `src/pages/SettingsPage.tsx`
**Impact:** Contains club details form, operating hours editor, pricing rules editor, slot duration config — all in one component. Difficult to maintain, test, and reason about.
**Recommendation:** Split into `ClubDetailsSettings`, `OperatingHoursSettings`, `PricingSettings` components.

#### M2. `window.confirm()` Used for Destructive Actions
**Files:** `CourtsPage.tsx:127`, `BookingPopup.tsx:46`
**Impact:** Blocks the main thread, looks unprofessional, and can't be styled. Inconsistent with the rest of the UI which uses the `Modal` component.
**Recommendation:** Use the existing `Modal` component with a confirmation dialog pattern (similar to the delete confirmation in `AdminUsersPage`).

#### M3. Modal Missing Focus Trap (Accessibility)
**File:** `src/components/ui/Modal.tsx`
**Impact:** Users can Tab out of the modal to background elements. WCAG 2.1 Level AA violation.
**Recommendation:** Implement focus trap logic — on open, focus the first focusable element; on Tab at the last element, cycle back to first.

#### M4. Missing `aria-label` on Icon-Only Buttons
**Files:** Multiple (Modal close button, Sidebar collapse, Header dropdown, Court card actions)
**Impact:** Screen reader users can't determine button purpose.
**Recommendation:** Add `aria-label` to all buttons that only contain an icon.

#### M5. Inconsistent Date Formatting
**Impact:** Date formatting logic (`toLocaleDateString('en-US', {...})`) is duplicated across 8+ files with slightly different format options.
**Recommendation:** The `src/utils/date.ts` file exists — add centralized `formatDate` and `formatShortDate` helpers there.

#### M6. Clipboard Fallback Missing in StaffPage and InviteClubPage
**Files:** `StaffPage.tsx:79`, `InviteClubPage.tsx:94`
**Impact:** Same clipboard bug as DashboardPage — `navigator.clipboard.writeText()` called without try-catch.
**Recommendation:** Apply same fix as DashboardPage (wrap in try-catch).

---

### Low Priority

#### L1. Missing Loading Skeletons
**Impact:** All data-loading states show plain text "Loading..." — a skeleton UI would feel more polished.

#### L2. No Test Framework Configured
**Impact:** Zero test coverage. No unit tests for validation logic, pricing rules, auth flow.
**Recommendation:** Set up Vitest (matches Vite ecosystem) with React Testing Library.

#### L3. Color-Only Status Indicators
**File:** `PricingStep.tsx` (onboarding) day validation dots
**Impact:** Red/yellow dots convey status through color alone — invisible to colorblind users.
**Recommendation:** Add text labels or patterns (checkmark/warning icon).

#### L4. Hardcoded Coordinates in OnboardingWizard
**File:** `OnboardingWizard.tsx:36`
**Impact:** Default coordinates are Barcelona `[41.3851, 2.1734]`. Not problematic but could confuse non-Barcelona users.

#### L5. `BookingPopup` Uses `window.confirm()` for Cancellation
**File:** `src/components/bookings/BookingPopup.tsx:46`
**Impact:** Same as M2 — should use Modal.

---

## Architecture Observations

### What's Done Well
- **Zustand with persist middleware** — Clean auth state management with automatic localStorage sync
- **Route guard components** (`ProtectedRoute`, `RequireClub`, `ClubsLoader`) — Proper access control at the routing layer
- **Toast notification system** — Centralized via Zustand store, consistent UX
- **ErrorBoundary wrapping the entire app** — Crash recovery in place
- **Club data caching** in `clubData.ts` with 5-minute TTL — Avoids redundant API calls
- **URL sync in CalendarPage** — Date persists in search params for shareability
- **Proper Axios interceptors** — Auto-injects auth header, handles 401
- **Type definitions** — Comprehensive `types/index.ts` covers all domain models

### Areas for Improvement
- **No custom hooks** — Modal state, async loading, form handling patterns are repeated everywhere. Extract `useModal`, `useAsync`, `useForm` hooks.
- **Business logic in components** — Pricing validation, date calculations, coverage checks should live in utility modules, not inside 1000-line page components.
- **No error tracking** — Errors are displayed to users but never logged for debugging. Consider Sentry or similar.
- **No feature flags** — The `USE_DUMMY_DATA` pattern is a poor man's feature flag. Use environment variables or a proper feature flag service.

---

## Security Checklist

| Check | Status | Notes |
|-------|--------|-------|
| XSS protection | Partial | React escapes by default, but no CSP headers |
| JWT storage | Risk | localStorage is accessible to XSS |
| CSRF protection | N/A | JWT-based auth, no cookies |
| Input validation | Partial | Email/phone validated, but coordinates and numeric ranges are weak |
| Role-based access | Partial | Route guards exist, but `USE_DUMMY_DATA` bypasses them |
| Sensitive data in URL | OK | Tokens in URL paths (invite links) is standard practice |
| Dependency audit | Not checked | Run `npm audit` before launch |

---

## Summary of Changes Made

| File | Change |
|------|--------|
| `src/components/ui/Modal.tsx` | Added Escape key handler |
| `src/pages/InviteAcceptPage.tsx` | Removed redundant `localStorage.setItem` calls |
| `src/pages/DashboardPage.tsx` | Wrapped clipboard in try-catch; replaced mock stats with error toast |
| `src/pages/CalendarPage.tsx` | Replaced 4 mock-data fallbacks with error toasts |
| `src/pages/CourtsPage.tsx` | Replaced 4 mock-data fallbacks with error toasts |
| `src/pages/RevenuePage.tsx` | Removed `USE_DUMMY_DATA` from `isOwner` permission check |
| `index.html` | Fixed page title from "admin" to "PadelTime Admin" |

**TypeScript compilation:** Passes cleanly after all changes (`npx tsc --noEmit --skipLibCheck`).
