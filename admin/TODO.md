# PadelTime Admin - Pre-Launch TODO

**Last Updated:** February 2026
**Status:** Beta Ready - Not Production Ready

---

## Critical (Must Fix Before Launch)

### Code Cleanup

- [ ] Remove console.error statements:
  - `src/App.tsx:58`
  - `src/pages/DashboardPage.tsx:62, 79`
  - `src/pages/SetupPage.tsx:91, 168`
  - `src/pages/SettingsPage.tsx:215, 272, 310, 573`
- [ ] Replace mock data fallbacks with proper error states:
  - `CalendarPage.tsx:104-215` (bookings, courts, hours)
  - `DashboardPage.tsx:42-50` (stats)
  - `CourtsPage.tsx:61-66` (courts)
- [ ] Replace browser `alert()` with proper error UI in CourtForm, CourtsPage

### Error Handling

- [ ] Add toast notification system for user feedback
- [ ] Implement error boundary component for crash recovery
- [ ] Show meaningful errors when API calls fail (not silent fallbacks)
- [ ] Test 401/403 error handling (token expiry, unauthorized access)

### Testing

- [ ] Set up Vitest test framework
- [ ] Add tests for auth flow (login, logout, token refresh)
- [ ] Add tests for booking creation and validation
- [ ] Add tests for pricing rule logic (overlap detection, gap validation)
- [ ] Add tests for operating hours validation

---

## High Priority (Should Fix Before Launch)

### Missing Features - Staff Management

- [ ] Create `/staff` route and page
- [ ] Build staff list component with role display
- [ ] Implement invite staff modal (email input)
- [ ] Add remove staff confirmation dialog
- [ ] Connect to backend endpoints:
  - `GET /club-owner/clubs/{clubId}/staff`
  - `POST /club-owner/clubs/{clubId}/staff`
  - `DELETE /club-owner/clubs/{clubId}/staff/{staffId}`

### Missing Features - Revenue & Payouts

- [ ] Create `/revenue` route and page
- [ ] Build revenue dashboard with charts/stats
- [ ] Add date range filter for revenue data
- [ ] Create payout history table
- [ ] Connect to backend endpoints:
  - `GET /club-owner/clubs/{clubId}/revenue`
  - `GET /club-owner/clubs/{clubId}/payouts`

### Missing Features - Admin Panel

- [ ] Create `/admin/users` page for user management
- [ ] Create `/admin/clubs` page for all clubs view
- [ ] Create `/admin/stats` page for platform statistics
- [ ] Implement user impersonation feature
- [ ] Connect to backend endpoints:
  - `GET /admin/users`, `PATCH /admin/users/{id}`, `DELETE /admin/users/{id}`
  - `GET /admin/clubs`, `PATCH /admin/clubs/{id}`
  - `GET /admin/stats`
  - `POST /admin/impersonate/{userId}`

### Validation

- [ ] Add email format validation (beyond HTML5 type="email")
- [ ] Add phone number validation with country-specific formats
- [ ] Add court creation form validation (required fields)
- [ ] Add coordinate validation in club setup
- [ ] Add password strength indicator on invite accept page

### UX Improvements

- [ ] Add loading indicators for all async operations
- [ ] Add confirmation dialogs for destructive actions (delete court, cancel booking)
- [ ] Test responsive design on tablet and mobile viewports
- [ ] Add proper empty states (no bookings, no courts, etc.)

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

- [ ] Add keyboard shortcuts (Esc to close modals, Enter to submit)
- [ ] Implement dark mode support
- [ ] Add tooltips for complex UI elements
- [ ] Add undo functionality for accidental changes
- [ ] Improve date picker UX (range selection, quick presets)
- [ ] Add animations for page transitions

### Code Quality

- [ ] Add Prettier configuration for consistent formatting
- [ ] Split large components:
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

| Category | Hours |
| -------- | ----- |
| Critical issues (code cleanup, error handling) | 16-20 |
| Staff management feature | 12-16 |
| Revenue/payouts feature | 12-16 |
| Admin panel expansion | 16-24 |
| Testing setup + critical tests | 12-16 |
| UX polish | 8-12 |
| **Total to Production** | **76-104** |

### Minimum Viable Launch

If launching with reduced scope (8-12 hours):

1. Remove all console statements
2. Add basic error boundary
3. Replace alert() with simple error modals
4. Disable/hide incomplete features (staff, revenue)
5. Add disclaimer for beta status
