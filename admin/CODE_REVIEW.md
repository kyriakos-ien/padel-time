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

### ~~C1. Race Condition in Staff Invite Acceptance~~ FIXED (Feb 13, 2026)
**File:** `backend/src/club-owner/club-owner.service.ts`
**Fix applied:** Created atomic PL/pgSQL function `accept_staff_invite()` (migration `017_atomic_accept_staff_invite.sql`) with `SELECT ... FOR UPDATE` row locking. Password hashed in Node.js, everything else (validate invite, find/create user, insert staff, mark accepted) in a single transaction. Service now calls `supabase.rpc('accept_staff_invite')`.

### ~~C2. SQL Injection Risk in Admin Search~~ FIXED (Feb 13, 2026)
**File:** `backend/src/admin/admin.service.ts`
**Fix applied:** Added `sanitizeSearch()` helper that strips PostgREST-special characters (`. , ( ) " % \`) before interpolation. Applied to all 3 search/filter points: user search, club search, and city filter.

### ~~C3. Token Limbo State in Login~~ FIXED (Feb 13, 2026)
**File:** `admin/src/pages/LoginPage.tsx`
**Fix applied:** Replaced three sequential Zustand calls (`setClubs`, `setClub`, `setAuth`) with a single atomic `useAuthStore.setState()`. Catch block now fully resets all auth state (not just token). Sentry context set after state is committed.

### ~~C4. Missing AbortController in SetupPage~~ FIXED (Feb 13, 2026)
**File:** `admin/src/pages/SetupPage.tsx`
**Fix applied:** Added `cancelled` flag with cleanup return. All state updates (`setClubData`, `setOperatingHours`, `setCourts`, `setCourtEdits`, `setLoading`, `setError`) are guarded by `if (cancelled) return` checks after each async call.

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

## Security Audit (Feb 13, 2026)

### ~~S1. Horizontal Privilege Escalation: Court PATCH/DELETE~~ FIXED
**Routes:** `PATCH /courts/:courtId`, `DELETE /courts/:courtId`
**Issue:** Used `requireRole('CLUB_OWNER', 'ADMIN')` — any CLUB_OWNER could hit another club's court by UUID. Service-layer had ownership check, but route-level auth was insufficient for defense-in-depth.
**Fix:** Changed routes to `/clubs/:clubId/courts/:courtId` with `requireClubAccess('owner_only')`. Updated frontend API + mutation hooks to pass `clubId`.

### ~~S2. Horizontal Privilege Escalation: Pricing DELETE~~ FIXED
**Route:** `DELETE /pricing/:ruleId`
**Issue:** Same pattern as S1 — `requireRole` instead of `requireClubAccess`.
**Fix:** Changed to `/clubs/:clubId/pricing/:ruleId` with `requireClubAccess('owner_only')`. Updated 3 frontend API files.

### ~~S3. Broken Admin Check in Booking Operations~~ FIXED
**Routes:** `PATCH /bookings/:bookingId`, `POST /bookings/:bookingId/check-in`, `POST /bookings/:bookingId/send-reminder`
**Issue:** Used `req.userRole` which doesn't exist on `AuthRequest` — always `undefined`. Admins couldn't manage bookings because the check always returned `false`.
**Fix:** Changed all 3 occurrences to `req.user?.role === 'ADMIN'`.

### ~~S4. password_hash Exposed in API Responses~~ FIXED (Feb 13, 2026)
**Issue:** Supabase `.select('*')` returns `password_hash` from DB, and it was serialized to JSON in all user-returning endpoints.
**Fix applied:** Created `sanitizeUser()`/`sanitizeUsers()` utility (`utils/sanitize.ts`) that strips `password_hash`, `invite_token`, `invite_token_expires_at`. Applied in all 4 controllers: auth, admin, users, club-owner.

### ~~S5. Hardcoded JWT_SECRET Fallback~~ FIXED (Feb 13, 2026)
**Issue:** `auth.service.ts` had `process.env.JWT_SECRET || 'your-secret-key'` — server would start with a known secret if env var was missing. Same fallback existed in `club-owner.service.ts`.
**Fix applied:** Removed fallback; server now throws `FATAL: JWT_SECRET environment variable is required` at startup. Club-owner service now uses centralized `generateToken()` from auth service.

### ~~S6. No Rate Limiting on Auth Endpoints~~ FIXED (Feb 13, 2026)
**Issue:** All auth endpoints had zero rate limiting — OTP brute-force (999,999 attempts), password brute-force, and invite token guessing were all possible.
**Fix applied:** Added `express-rate-limit` with two tiers:
- **Strict** (5 req/15min per IP): login, OTP verify, social auth, invite accept
- **Moderate** (20 req/15min per IP): OTP send, email signup

### ~~S7. CORS Allows All Origins~~ FIXED (Feb 13, 2026)
**Issue:** `cors()` with no options allowed any website to make authenticated requests.
**Fix applied:** CORS now reads allowed origins from `CORS_ORIGINS` env var (comma-separated). Defaults to `http://localhost:5173,http://localhost:8081` for development. Set to production domains in deployment.

### ~~S8. Staff Invite Password Optional~~ FIXED (Feb 13, 2026)
**Issue:** `acceptStaffInviteSchema` had `password: z.string().min(8).optional()` — new users could create accounts with no password.
**Fix applied:** Added `.refine()` validation: password, first_name, and last_name must all be provided together (new users) or all absent (existing users). Max length 128 added. PG function also enforces this server-side.

### Remaining Security Items
- **Booking operations**: Use inline access checks instead of `requireClubAccess` middleware (functional but inconsistent; refactor when restructuring routes)

## Security Checklist

| Check | Status | Notes |
|-------|--------|-------|
| XSS protection | OK | React escapes by default |
| SQL injection | OK | Admin search sanitized (Feb 13) |
| JWT storage | OK | Zustand persist (localStorage) |
| Input validation | OK | Zod on backend |
| Role-based access | OK | requireClubAccess middleware; court/pricing routes fixed (Feb 13) |
| Horizontal escalation | OK | All resource endpoints scoped to clubId (Feb 13) |
| Admin privilege check | OK | `req.user?.role` fixed (Feb 13) |
| Sensitive data in responses | OK | password_hash stripped via sanitizeUser (Feb 13) |
| JWT secret management | OK | No hardcoded fallback, fails fast (Feb 13) |
| Error tracking | OK | Sentry configured |
| Rate limiting | OK | express-rate-limit on all auth endpoints (Feb 13) |
| CORS | OK | Restricted to CORS_ORIGINS env var (Feb 13) |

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
| C1: Atomic staff invite acceptance | PG function with row locking prevents race conditions |
| C2: Sanitize admin search input | Strips PostgREST-special chars from search strings |
| C3: Atomic login state | Single setState prevents auth/club state mismatch |
| C4: SetupPage cancellation guard | Prevents state updates after navigation away |
| S1: Court routes scoped to clubId | Prevents cross-club court modification |
| S2: Pricing delete scoped to clubId | Prevents cross-club pricing rule deletion |
| S3: Fix `req.userRole` → `req.user?.role` | Admins can now manage bookings correctly |
| S4: Strip password_hash from responses | sanitizeUser() applied in all 4 controllers |
| S5: Remove hardcoded JWT_SECRET fallback | Server crashes if env var missing |
| S6: Rate limiting on auth endpoints | express-rate-limit with strict/moderate tiers |
| S7: CORS restricted to allowed origins | Reads from CORS_ORIGINS env var |
| S8: Staff invite password required | Zod refine ensures password+name for new users |
