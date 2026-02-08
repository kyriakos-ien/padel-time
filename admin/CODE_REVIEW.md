# PadelTime Admin - Pre-Production Code Review

**Date:** February 8, 2026
**Reviewer:** Claude (Staff Engineer Review)
**Scope:** Full codebase audit before production deployment
**Status:** Review complete — issues categorized by severity

---

## Executive Summary

The admin panel is well-architected with React Query, proper error boundaries, and Sentry integration. However, the comprehensive review identified several issues that should be addressed before production:

- **Critical:** 4 issues (security/data integrity)
- **High:** 8 issues (bugs that could cause failures)
- **Medium:** 12 issues (UX problems, validation gaps)
- **Low:** 10 issues (code quality, accessibility)

---

## Critical Issues (Fix Before Production)

### C1. Race Condition in Staff Invite Acceptance
**File:** `backend/src/club-owner/club-owner.service.ts:2169-2303`
**Issue:** The `acceptStaffInvite()` function is not atomic. Two simultaneous requests could:
1. Both check if user exists → both return "not found"
2. Both create users with same email → UNIQUE constraint violation
3. Staff added but token not cleared if update fails

**Fix:** Create a PostgreSQL function with transaction semantics (similar to `replace_club_pricing_rules`).

### C2. SQL Injection Risk in Admin Search
**File:** `backend/src/admin/admin.service.ts:36`
**Issue:** Search uses string interpolation in `.or()` filter:
```typescript
query = query.or(`first_name.ilike.%${options.search}%,...`);
```
While Supabase parameterizes this, the pattern is risky if input validation fails.

**Fix:** Validate search string to alphanumeric + spaces only, or use separate `.ilike()` calls.

### C3. Token Limbo State in Login
**File:** `admin/src/pages/LoginPage.tsx:50`
**Issue:** If `setClubs()` or `setClub()` fail after `setAuth()` is called, user is authenticated but without club data, causing potential crashes or redirect loops.

**Fix:** Wrap all state updates in try-catch and only call `setAuth()` after clubs are successfully fetched.

### C4. Missing AbortController in SetupPage
**File:** `admin/src/pages/SetupPage.tsx:43-98`
**Issue:** The `useEffect` that loads club data doesn't have an AbortController. If user navigates away before async operations complete, state updates will cause React warnings and potential memory leaks.

**Fix:** Add AbortController pattern:
```typescript
useEffect(() => {
  const controller = new AbortController();
  // ... async operations with signal check
  return () => controller.abort();
}, [deps]);
```

---

## High Severity Issues

### H1. Time Parsing Without Validation
**File:** `admin/src/pages/CalendarPage.tsx:128-129`
**Issue:** In `handleMoveBooking`, time is parsed with `parseInt(newTime.split(':')[0])`. Malformed time (e.g., "25:00" or "invalid") returns NaN, causing incorrect conflict detection.

**Fix:** Validate time format before parsing or use a date library.

### H2. Stale Booking Conflict Check
**File:** `admin/src/pages/CalendarPage.tsx:131-142`
**Issue:** Conflict detection uses local `bookings` array. If another client moved/canceled a booking, the check is stale and may allow invalid moves.

**Fix:** Rely on backend validation and show user-friendly error on 409 Conflict.

### H3. State Overwrite in SettingsPage
**File:** `admin/src/pages/SettingsPage.tsx:33-80`
**Issue:** `useEffect` hooks sync React Query data to local state. If refetch happens during form editing, user edits are overwritten.

**Fix:** Use a "dirty" flag to prevent overwriting unsaved edits, or use separate editing state.

### H4. Optimistic Update Race Condition
**File:** `admin/src/pages/AdminClubsPage.tsx:143-177`
**Issue:** Rapid clicks on the same toggle button queue multiple mutations. The `toggleOverrides` state cleanup can cause stale state.

**Fix:** Disable button while mutation is pending.

### H5. Unsafe Permission Check
**File:** `admin/src/pages/RevenuePage.tsx:85`
**Issue:** `isOwner = user?.role === 'ADMIN' || club?.owner_user_id === user?.id` could fail if `user.id` is undefined.

**Fix:** Add explicit null checks: `user?.id && (user.role === 'ADMIN' || club?.owner_user_id === user.id)`.

### H6. Manual Booking Outside Operating Hours
**File:** `backend/src/club-owner/club-owner.service.ts:1383-1517`
**Issue:** When creating manual booking, no validation against operating hours. A 2-hour booking at 7 PM when club closes at 8 PM is allowed.

**Fix:** Validate booking end time against club closing time.

### H7. Event Player Addition to Past Events
**File:** `backend/src/club-owner/club-owner.service.ts:2682-2813`
**Issue:** `addPlayerToEvent()` doesn't check if event start_at is in the past.

**Fix:** Add temporal validation: `if (new Date(event.start_at) < new Date()) throw new BadRequestError('Cannot add players to past events');`

### H8. Insufficient Pricing Rule Validation
**File:** `backend/src/club-owner/club-owner.service.ts:1203-1227`
**Issue:** `bulkReplacePricingRules()` doesn't validate:
- start_time < end_time
- No duplicate rules for same slot
- Price > 0 (not just >= 0)

**Fix:** Add validation in controller before calling service.

---

## Medium Severity Issues

### M1. CSV Import Without Proper Parsing
**File:** `admin/src/pages/PlayersPage.tsx:195-203`
**Issue:** CSV splits on comma without handling quoted fields. Phone like `"+34,123,456"` breaks parsing.

**Fix:** Use a CSV library like `papaparse`.

### M2. Clipboard False Success
**File:** `admin/src/pages/StaffPage.tsx:56-62`
**Issue:** Shows success toast even if clipboard write fails.

**Fix:** Only show success toast if clipboard succeeds.

### M3. Missing Email Uniqueness Check
**File:** `backend/src/admin/admin.service.ts:91-118`
**Issue:** `updateUser()` allows changing email without checking uniqueness. DB constraint gives unhelpful error.

**Fix:** Check for existing email before update.

### M4. Form Coordinate Validation
**File:** `admin/src/pages/InviteClubPage.tsx:36-37`
**Issue:** Latitude/longitude default to 0. Validation `!formData.latitude` rejects valid (0,0) location.

**Fix:** Initialize to `null` and validate against `!= null`.

### M5. Phone Validation Insufficient
**File:** `backend/src/club-owner/club-owner.service.ts:1404`
**Issue:** Phone normalized by removing spaces but not validated for format.

**Fix:** Add minimum length and format validation.

### M6. Dashboard Stats Wrong Table Name
**File:** `backend/src/club-owner/club-owner.service.ts:1292`
**Issue:** Queries `operating_hours` table but should be `club_open_hours`.

**Fix:** Change table name.

### M7. Search Request Race Condition
**File:** `admin/src/pages/PlayersPage.tsx:55-61`
**Issue:** Search debounce doesn't cancel in-flight requests. Old results may overwrite new ones.

**Fix:** React Query handles this via queryKey, but verify all dependencies are included.

### M8. Shared Action Progress State
**File:** `admin/src/pages/StaffPage.tsx:126-139`
**Issue:** `actionInProgress` is shared between resend and cancel actions.

**Fix:** Use separate states or a map of action states.

### M9. Modal Error Handler
**File:** `admin/src/components/ui/Modal.tsx:47`
**Issue:** If `onClose` throws, error is silently swallowed.

**Fix:** Add try-catch or ensure parent memoizes callback.

### M10. Missing Trust Score Validation
**File:** `backend/src/admin/admin.service.ts`
**Issue:** No defensive validation in service layer for trust_score range.

**Fix:** Add range check 0-10.

### M11. Missing Timezone Validation
**File:** `backend/src/club-owner/club-owner.controller.ts:28`
**Issue:** Timezone validated as string but not checked against valid IANA timezones.

**Fix:** Validate using `Intl.DateTimeFormat`.

### M12. File Upload Input Not Reset
**File:** `admin/src/pages/PlayersPage.tsx:179-218`
**Issue:** After import, file input value not cleared. Can't re-upload same file.

**Fix:** Add ref to input and reset value.

---

## Low Severity Issues

| Issue | File | Description |
|-------|------|-------------|
| L1 | PlayersPage.tsx:297 | Missing aria-label on search input |
| L2 | BookingSidebar.tsx:150+ | Missing form labels for accessibility |
| L3 | Modal.tsx:93 | Missing aria-describedby for dialog |
| L4 | Sidebar.tsx:40 | localStorage.setItem without try-catch |
| L5 | CourtColumn.tsx | Missing default values for startHour/endHour props |
| L6 | Multiple | Audit logs not wrapped in try-catch |
| L7 | Multiple | Inconsistent error messages |
| L8 | StaffInviteAcceptPage.tsx:269 | Password strength calc on every render (should memoize) |
| L9 | RevenuePage.tsx:299 | Missing currency default in chart tooltip |
| L10 | CourtsPage.tsx:88 | Form key reset before editingCourt set |

---

## What's Working Well

### Architecture
- React Query adoption with 3-tier caching (static/volatile/admin)
- Zustand auth store with persist middleware
- Route guards (ProtectedRoute, RequireClub, ClubsLoader)
- Sentry error tracking with user/club context
- Atomic pricing save via PostgreSQL transaction

### Security
- JWT auth with Axios interceptor
- Zod validation on all backend endpoints
- Role-based access control (owner vs staff)
- XSS protection (React escapes by default)

### Code Quality
- 104 tests passing (pricing, booking, validation, dates, auth, API)
- Error boundaries per route
- Loading skeletons for better UX
- Mutation buttons disabled while pending

---

## Recommended Fix Priority

### Before Production (This Week)
1. **C1** - Staff invite race condition (security)
2. **C2** - SQL injection risk (security)
3. **C3** - Login token limbo (UX crash)
4. **C4** - SetupPage abort controller (memory leak)
5. **H6** - Operating hours validation (data integrity)
6. **M6** - Wrong table name in dashboard (bug)

### Next Sprint
1. **H1-H5** - Remaining high severity frontend issues
2. **H7-H8** - Backend validation gaps
3. **M1-M5** - Input validation improvements

### Ongoing
1. **M7-M12** - UX polish
2. **L1-L10** - Accessibility and code quality

---

## Test Coverage

| File | Tests | Coverage Area |
|------|-------|---------------|
| pricing.test.ts | 24 | createDefaultPeriods, validateDayCoverage, checkOverlaps |
| booking.test.ts | 18 | generateTimeOptions, isTimeSlotBooked |
| validation.test.ts | 29 | Email, phone, password, coordinates |
| date.test.ts | 20 | formatDate, generateTimeSlots, getSlotPosition |
| auth.test.ts | 8 | Zustand store operations |
| client.test.ts | 5 | Axios interceptors |
| **Total** | **104** | |

---

## Security Checklist

| Check | Status | Notes |
|-------|--------|-------|
| XSS protection | OK | React escapes by default |
| SQL injection | REVIEW | String interpolation in admin search |
| JWT storage | OK | Zustand persist (localStorage) |
| Input validation | OK | Zod on backend |
| Role-based access | OK | requireClubAccess middleware |
| Error tracking | OK | Sentry configured |
| Rate limiting | MISSING | No rate limits on sensitive endpoints |

---

## Completed Improvements (Feb 8, 2026)

| Change | Impact |
|--------|--------|
| R-1: Deleted useBookingActions.ts | CalendarPage uses mutation hooks directly |
| R-2: PageErrorBoundary | Page errors don't crash whole app |
| R-3: Atomic pricing save | PostgreSQL transaction prevents partial state |
| R-4: Loading skeletons | Better UX during data fetching |
| R-5: refetchOnWindowFocus | Volatile data auto-refreshes |
| R-7: BookingPopup uses Modal | Consistent accessibility |
| R-8: Rate limiting on buttons | All mutations have loading states |
| R-9: Sentry error tracking | Errors reported with context |
