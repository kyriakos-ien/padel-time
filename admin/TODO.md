# PadelTime Admin - Pre-Launch TODO

**Last Updated:** February 5, 2026
**Status:** Beta Ready - Not Production Ready

---

## Critical (Must Fix Before Launch)

### Code Cleanup

- [x] ~~Remove console.error statements~~ (Done - 10 statements removed)
- [x] ~~Replace mock data fallbacks with proper error states~~ (Done - CalendarPage, DashboardPage, CourtsPage now show `toast.error()` instead of silently falling back to mock data)
- [x] ~~Replace browser `alert()` with proper error UI~~ (Done - CalendarPage now shows dismissable error banner)

### Error Handling

- [x] ~~Add toast notification system for user feedback~~ (Done - integrated in Settings, Calendar, Courts, Dashboard)
- [x] ~~Implement error boundary component for crash recovery~~ (Done - wraps entire app)
- [x] ~~Show meaningful errors when API calls fail (not silent fallbacks)~~ (Done - all catch blocks in CalendarPage, DashboardPage, CourtsPage now show `toast.error()` with specific messages)
- [x] ~~Fix Modal missing Escape key handler~~ (Done - added keydown listener in Modal.tsx)
- [x] ~~Fix redundant localStorage writes in InviteAcceptPage~~ (Done - removed direct localStorage calls, store handles persistence)
- [x] ~~Fix unhandled clipboard API error in DashboardPage~~ (Done - wrapped in try-catch with fallback toast)
- [x] ~~Fix RevenuePage permission check bypassed by USE_DUMMY_DATA~~ (Done - removed flag from isOwner expression)
- [x] ~~Fix generic page title in index.html~~ (Done - changed from "admin" to "PadelTime Admin")
- [ ] Test 401/403 error handling (token expiry, unauthorized access)
- [ ] Remove `USE_DUMMY_DATA = true` from RevenuePage, AdminUsersPage, AdminClubsPage, AdminStatsPage (still hardcoded — pages show fake data)
- [ ] Fix 401 interceptor hard redirect (loses app state — should use store logout + router navigate)

### Testing

- [ ] Set up Vitest test framework
- [ ] Add tests for auth flow (login, logout, token refresh)
- [ ] Add tests for booking creation and validation
- [ ] Add tests for pricing rule logic (overlap detection, gap validation)
- [ ] Add tests for operating hours validation

---

## High Priority (Should Fix Before Launch)

### Missing Features - Staff Management

- [x] ~~Create `/staff` route and page~~ (Done)
- [x] ~~Build staff list component with role display~~ (Done)
- [x] ~~Implement invite staff modal (email input)~~ (Done - with invite link system)
- [x] ~~Add remove staff confirmation dialog~~ (Done)
- [x] ~~Connect to backend endpoints~~ (Done - full invite link system with token-based flow)
  - Backend migration: `010_staff_invites.sql`
  - New endpoints: create/list/cancel/resend invites, validate/accept tokens
  - Public accept page: `/staff-invite/:token`

### Missing Features - Revenue & Payouts

- [x] ~~Create `/revenue` route and page~~ (Done)
- [x] ~~Build revenue dashboard with charts/stats~~ (Done - line/bar charts with Recharts)
- [x] ~~Add date range filter for revenue data~~ (Done - Today/Week/Month/Year presets)
- [x] ~~Create payout history table~~ (Done - with status badges)
- [x] ~~Connect to backend endpoints~~ (Done)
  - Enhanced `GET /club-owner/clubs/{clubId}/revenue?detailed=true` with breakdowns
  - `GET /club-owner/clubs/{clubId}/payouts`
- [x] ~~Export to CSV~~ (Done - exports summary + daily/weekly/hourly breakdowns)

### Missing Features - Admin Panel

- [x] ~~Create `/admin/users` page for user management~~ (Done - paginated table, search, role filter, edit/delete modals)
- [x] ~~Create `/admin/clubs` page for all clubs view~~ (Done - paginated table, search, edit modal, active toggle)
- [x] ~~Create `/admin/stats` page for platform statistics~~ (Done - stat cards for users/clubs/bookings/revenue with breakdowns)
- [x] ~~Implement user impersonation feature~~ (Done - button on users page, calls setAuth + redirects)
- [x] ~~Connect to backend endpoints~~ (Done - API client at `src/api/superadmin.ts`, using dummy data until backend endpoints are built)
  - `GET /admin/users`, `PATCH /admin/users/{id}`, `DELETE /admin/users/{id}`
  - `GET /admin/clubs`, `PATCH /admin/clubs/{id}`
  - `GET /admin/stats`
  - `POST /admin/users/{id}/impersonate`
- [x] ~~Admin sidebar section~~ (Done - ADMIN-only nav with Users/Clubs/Stats, red active highlight)
- [x] ~~Admin route guards~~ (Done - ProtectedRoute + role check, no RequireClub)

### Validation

- [x] ~~Add email format validation (beyond HTML5 type="email")~~ (Done - `isValidEmail` in StaffPage, SettingsPage, AdminUsersPage, ClubDetailsStep)
- [x] ~~Add phone number validation with country-specific formats~~ (Done - `getPhoneError` in SettingsPage, ClubDetailsStep)
- [x] ~~Add court creation form validation (required fields)~~ (Done - name required + 50 char max in CourtForm)
- [x] ~~Add coordinate validation in club setup~~ (Done - `isValidLatitude`/`isValidLongitude` in ClubDetailsStep)
- [x] ~~Add password strength indicator on invite accept page~~ (Done - strength meter bar + label in StaffInviteAcceptPage)

### UX Improvements

- [x] ~~Add loading indicators for all async operations~~ (Done - BookingPopup cancel, CourtsPage delete, AdminUsersPage impersonate)
- [x] ~~Add confirmation dialogs for destructive actions (delete court, cancel booking)~~ (Done - Modal for court delete, inline confirm for booking cancel, window.confirm for admin toggle/staff invite cancel)
- [x] ~~Test responsive design on tablet and mobile viewports~~ (Done - reviewed, responsive patterns already in place: sidebar collapse, overflow-x-auto tables, responsive grids)
- [x] ~~Add proper empty states (no bookings, no courts, etc.)~~ (Done - AdminUsersPage and AdminClubsPage with icons + subtext; CourtsPage and StaffPage already had good empty states)

---

## Medium Priority (Nice to Have)

### Features

- [ ] Export bookings to CSV/Excel
- [ ] Export revenue reports
- [ ] Search/filter for bookings list
- [ ] Search/filter for courts list
- [ ] Bulk operations (select multiple bookings/courts)
- [ ] Booking notes/comments feature
- [ ] Calendar keyboard navigation

### Polish

- [x] ~~Add Escape key to close modals~~ (Done - Modal.tsx)
- [ ] Add more keyboard shortcuts (Enter to submit)
- [ ] Implement dark mode support
- [ ] Add tooltips for complex UI elements
- [ ] Add undo functionality for accidental changes
- [ ] Improve date picker UX (range selection, quick presets)
- [ ] Add animations for page transitions

### Code Quality

- [ ] Add Prettier configuration for consistent formatting
- [ ] Split large components:
  - `SettingsPage.tsx` (1000+ lines) into ClubDetailsSettings, OperatingHoursSettings, PricingSettings
  - `PricingStep.tsx` (28KB) into smaller pieces
  - `CalendarPage.tsx` into CalendarView + BookingManager
- [ ] Add React Query for data fetching consistency
- [ ] Implement proper caching strategy

---

## Low Priority (Future)

- [ ] Multi-language support (i18n)
- [ ] Two-factor authentication
- [ ] Email notification preferences
- [ ] Webhook configuration for integrations
- [ ] API rate limiting feedback
- [ ] Offline support (PWA)
- [ ] Analytics integration
- [ ] Audit log viewer

---

## Backend Coordination Needed

Before final launch, verify with backend team:

- [ ] Confirm all endpoint paths match exactly
- [ ] Verify error response formats (status codes, message structure)
- [ ] Test pagination handling for large datasets
- [ ] Confirm staff management endpoints are ready
- [ ] Confirm revenue/payouts endpoints return expected data
- [ ] Test concurrent booking conflict handling

---

## Quick Reference

### Effort Estimates

| Category | Hours | Status |
| -------- | ----- | ------ |
| Critical issues (code cleanup, error handling) | 16-20 | Mostly Done |
| Staff management feature | 12-16 | Done |
| Revenue/payouts feature | 12-16 | Done |
| Admin panel expansion | 16-24 | Done |
| Testing setup + critical tests | 12-16 | Open |
| Validation | 8-12 | Done |
| UX polish | 8-12 | Partial |
| Remaining hardening (USE_DUMMY_DATA, 401, AbortController) | 4-6 | Open |
| **Remaining to Production** | **~28-40** | |

### Minimum Viable Launch

If launching with reduced scope (3-5 hours):

1. ~~Replace mock data fallbacks with proper error states~~ (Done)
2. ~~Add meaningful API error messages~~ (Done)
3. Remove `USE_DUMMY_DATA` flags from admin/revenue pages (or gate behind `import.meta.env.DEV`)
4. Test 401/403 handling
5. Fix 401 interceptor to use store logout instead of hard redirect
6. Add AbortController to async effects
7. Add disclaimer for beta status
