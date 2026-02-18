# PadelTime Admin - Pre-Launch TODO

**Last Updated:** February 5, 2026
**Status:** Beta Ready - Not Production Ready

---

## Critical (Must Fix Before Launch)

### Error Handling

- [x] ~~Test 401/403 error handling~~ (Done — 401 only triggers logout if user was authenticated; 403 shows backend permission message as toast)

### Recently Fixed (High Priority)

- [x] ~~Add AbortController / cancellation guard to async effects~~ (Done — DashboardPage, CalendarPage, CourtsPage, SettingsPage, StaffPage)
- [x] ~~Add search debouncing on admin pages~~ (Done — 300ms `useDebounce` hook for AdminUsersPage, AdminClubsPage)
- [x] ~~Fix NaN validation for parseInt/parseFloat in AdminUsersPage~~ (Done — trust_score 0-10, level 1-10 validated before submission)
- [x] ~~Fix LoginPage token limbo state~~ (Done — uses Zustand setState + cleanup in catch)

### Recently Fixed (Medium Priority)

- [x] ~~Split SettingsPage (1000+ lines)~~ (Done — VenueSettings, OperatingHoursSettings, PricingSettings + thin SettingsPage orchestrator)
- [x] ~~Replace window.confirm() with Modal dialogs~~ (Done — StaffPage cancel invite, AdminClubsPage toggle active)
- [x] ~~Add focus trap to Modal~~ (Done — Tab/Shift+Tab cycling, auto-focus first element, role="dialog", aria-modal)
- [x] ~~Add aria-label to icon-only buttons~~ (Done — Modal, Sidebar, Header, BookingPopup, CourtCard)
- [x] ~~Centralize date formatting~~ (Done — formatMediumDate helper, replaced toLocaleDateString in 5 files)
- [x] ~~Add clipboard try-catch in StaffPage and InviteClubPage~~ (Done — graceful fallback toast messages)

### Testing

- [x] ~~Set up Vitest test framework~~ (Done — Vitest 4 + @testing-library/react + jsdom, 104 tests passing)
- [x] ~~Add tests for auth flow (login, logout, token refresh)~~ (Done — 8 tests in auth.test.ts)
- [x] ~~Add tests for booking creation and validation~~ (Done — 18 tests in booking.test.ts)
- [x] ~~Add tests for pricing rule logic (overlap detection, gap validation)~~ (Done — 24 tests in pricing.test.ts)
- [x] ~~Add tests for operating hours validation~~ (Done — covered in validation.test.ts, 29 tests)

---

## Medium Priority (Nice to Have)

### Features

- [ ] Export bookings to CSV/Excel
- [x] ~~Export revenue reports~~ (Done — CSV export with cents-to-euros conversion)
- [ ] Search/filter for bookings list
- [ ] Search/filter for courts list
- [ ] Bulk operations (select multiple bookings/courts)
- [ ] Booking notes/comments feature
- [x] ~~Calendar keyboard navigation~~ (Done — arrow keys for dates, `t` for today, `n` for new booking)

### Polish

- [x] ~~Add more keyboard shortcuts (Enter to submit)~~ (Done — form wrappers in AdminUsersPage, AdminClubsPage, StaffPage, PlayersPage modals)
- [x] ~~Make dashboard mobile-friendly~~ (Done — hamburger sidebar, responsive tables/toolbars/filters, 375px min width, iOS Safari viewport fix)
- [ ] Implement dark mode support
- [x] ~~Add tooltips for complex UI elements~~ (Done — CSS Tooltip component applied to all icon-only buttons across pages)
- [x] ~~Add undo functionality for accidental changes~~ (Done — toast.undo() with action button; AdminClubsPage toggle active uses undo toast)
- [x] ~~Improve date picker UX (quick presets)~~ (Done — "Jump to" dropdown with Today, Tomorrow, This/Next Monday, This Saturday)
- [x] ~~Add animations for page transitions~~ (Done — CSS fade-in 150ms on route change via Layout.tsx)

### Code Quality

- [ ] Add Prettier configuration for consistent formatting
- [x] ~~Split large components~~ (Done — SettingsPage split into 3, PricingStep split into 4, CalendarPage hook extracted)
- [x] ~~Add React Query for data fetching consistency~~ (Done — 15+ queries, 15+ mutations, all pages migrated)
- [x] ~~Implement proper caching strategy~~ (Done — 3-tier: STATIC 5min, VOLATILE 30s, ADMIN 1min)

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
- [x] ~~Confirm revenue/payouts endpoints return expected data~~ (Done — dummy data removed, real API data with cents-to-euros conversion)
- [ ] Test concurrent booking conflict handling
