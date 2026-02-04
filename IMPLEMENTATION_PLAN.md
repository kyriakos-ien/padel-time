# PadelTime - Implementation Plan

This document outlines the step-by-step build sequence with current status.

---

## Current Status Summary

| Phase | Status | Completion |
|-------|--------|------------|
| 1. Core Infrastructure | ✅ Done | 100% |
| 2. Authentication | ✅ Done | 100% |
| 3. Court Discovery & Booking | 🔄 In Progress | 80% |
| 4. Public Games | 🔄 In Progress | 75% |
| 5. Club Owner Dashboard | 🔄 In Progress | 70% |
| 6. Admin Dashboard | 🔄 In Progress | 40% |
| 7. Testing & Polish | ⏳ Pending | 0% |
| 8. First Club Onboarding | ⏳ Pending | 0% |

**MVP Target**: 1 real club with 10 completed bookings

---

## Phase 1: Core Infrastructure ✅

### 1.1 Project Setup
- [x] Initialize React Native project with Expo SDK 54
- [x] Configure TypeScript
- [x] Set up folder structure (src/components, screens, services, etc.)
- [x] Install navigation dependencies
- [x] Configure theme constants

### 1.2 Backend Setup
- [x] Initialize Express project with TypeScript
- [x] Configure Supabase client
- [x] Set up error handling middleware
- [x] Configure Winston logger
- [x] Set up environment variables

### 1.3 Database Schema
- [x] Create initial schema (001_complete_schema.sql)
- [x] Set up enums (user_role, booking_type, slot_status, etc.)
- [x] Create core tables (users, clubs, courts, bookings, events)
- [x] Add PostGIS extension for geo queries
- [x] Create RPC functions (lock_slot, find_nearby_clubs, etc.)

### 1.4 Reusable Components
- [x] Button component (primary, secondary, outline, ghost variants)
- [x] Card component (elevated, outlined, filled variants)
- [x] Badge component (status variants + skill levels)
- [x] Input component (with error states)
- [x] Avatar component (image or initials)
- [x] Section component (with action button)

---

## Phase 2: Authentication ✅

### 2.1 Phone Authentication (Primary)
- [x] OTP send endpoint (/auth/phone/start)
- [x] OTP verify endpoint (/auth/phone/verify)
- [x] Twilio integration
- [x] PhoneVerificationScreen UI
- [x] JWT token generation and storage

### 2.2 Social Authentication
- [x] Apple Sign-In backend (token verification)
- [x] Google Sign-In backend (token verification)
- [x] Social login with phone verification requirement
- [x] Account linking (Apple/Google to existing account)

### 2.3 Email Authentication (Legacy)
- [x] Email signup endpoint
- [x] Email login endpoint
- [x] Password hashing with bcrypt

### 2.4 Auth Context & State
- [x] AuthContext with full state management
- [x] Token storage in expo-secure-store
- [x] Auto-login on app launch
- [x] Logout functionality

### 2.5 Onboarding Flow
- [x] SplashScreen (token check)
- [x] WelcomeScreen
- [x] UserTypeScreen (Player/Court Owner)
- [x] SkillLevelScreen
- [x] LocationSetupScreen
- [x] ProfileSetupScreen

---

## Phase 3: Court Discovery & Booking 🔄

### 3.1 Discovery API
- [x] GET /clubs/nearby (PostGIS search)
- [x] GET /clubs/:id (club details)
- [x] GET /clubs/:id/courts
- [x] GET /courts/:id/slots

### 3.2 Discovery UI
- [x] CourtsScreen with map and list
- [x] LocationContext for user position
- [x] CourtDetailScreen (club info, photos)
- [x] Slot availability display

### 3.3 Booking Flow
- [x] POST /bookings/private endpoint
- [x] Atomic slot locking via RPC
- [x] Pricing calculation from rules
- [x] Stripe PaymentIntent generation
- [ ] **Payment sheet in CourtDetailScreen**
- [ ] **Booking confirmation UI**

### 3.4 Booking Management
- [x] GET /bookings endpoint
- [x] POST /bookings/:id/cancel endpoint
- [x] BookingsContext
- [ ] **Bookings list in HomeScreen**
- [ ] **Booking detail view**

### 3.5 Stripe Webhooks
- [x] Webhook endpoint setup
- [x] payment_intent.succeeded handler
- [x] payment_intent.payment_failed handler
- [x] charge.refunded handler
- [x] Idempotency with stripe_webhook_events
- [ ] **End-to-end testing**

---

## Phase 4: Public Games 🔄

### 4.1 Event API
- [x] POST /events (create event)
- [x] POST /events/:id/join
- [x] POST /events/:id/confirm-payment
- [x] PATCH /events/:id/switch-team
- [x] POST /events/:id/cancel-participation
- [x] POST /events/:id/creator-cancel
- [x] GET /events (list with filters)
- [x] GET /events/my
- [x] GET /events/:id

### 4.2 Event UI
- [x] FindPlayersScreen (list of games)
- [x] MatchDetailScreen
- [x] CreateGameScreen
- [ ] **Join game payment flow**
- [ ] **Event filters (level, gender, date)**

### 4.3 Match Results
- [x] POST /events/:id/match-results
- [x] GET /events/:id/match-result
- [x] SubmitResultScreen UI
- [x] ConfirmResultScreen UI
- [ ] **Auto-prompt for result submission**

### 4.4 EventsContext
- [x] Events state management
- [x] Fetch available events
- [x] Fetch my events
- [ ] **Real-time updates (when event fills)**

---

## Phase 5: Club Owner Dashboard 🔄

### 5.1 Club Setup
- [x] POST /club-owner/clubs (create)
- [x] CourtOwnerSetupScreen
- [x] Club details form
- [x] Add first court
- [ ] **Operating hours setup**
- [ ] **Initial pricing setup**

### 5.2 Court Management
- [x] GET /club-owner/clubs/:id/courts
- [x] POST /club-owner/clubs/:id/courts
- [x] PATCH /club-owner/courts/:id
- [x] DELETE /club-owner/courts/:id
- [x] ManageCourtsScreen
- [ ] **Add court modal**
- [ ] **Edit court flow**

### 5.3 Hours & Pricing
- [x] PUT /club-owner/clubs/:id/hours
- [x] GET /club-owner/clubs/:id/hours
- [x] POST /club-owner/clubs/:id/pricing
- [x] GET /club-owner/clubs/:id/pricing
- [x] DELETE /club-owner/pricing/:id
- [ ] **Hours configuration UI**
- [ ] **Pricing rules UI**

### 5.4 Bookings View
- [x] GET /club-owner/clubs/:id/bookings
- [x] POST /club-owner/clubs/:id/bookings (manual)
- [x] BookingsScreen (club owner)
- [ ] **Calendar view**
- [ ] **Manual booking form**

### 5.5 Revenue & Payouts
- [x] GET /club-owner/clubs/:id/revenue
- [x] GET /club-owner/clubs/:id/payouts
- [ ] **DashboardScreen revenue cards**
- [ ] **Payout history view**

### 5.6 Staff Management
- [x] GET /club-owner/clubs/:id/staff
- [x] POST /club-owner/clubs/:id/staff
- [x] DELETE /club-owner/clubs/:id/staff/:id
- [x] check_club_access RPC function
- [ ] **Staff list in Settings**
- [ ] **Invite staff flow**

---

## Phase 6: Admin Dashboard 🔄

### 6.1 Backend API
- [x] GET /admin/users (paginated)
- [x] GET /admin/users/:id
- [x] PATCH /admin/users/:id
- [x] DELETE /admin/users/:id
- [x] GET /admin/clubs (paginated)
- [x] GET /admin/clubs/:id
- [x] PATCH /admin/clubs/:id
- [x] GET /admin/stats
- [x] POST /admin/impersonate/:userId
- [x] POST /admin/clubs/invite
- [x] GET /admin/clubs/pending
- [x] POST /admin/clubs/:id/resend-invite

### 6.2 Web Dashboard (React/Next.js)
- [x] Project setup in /admin folder
- [ ] **Authentication (admin login)**
- [ ] **Users list page**
- [ ] **User detail/edit page**
- [ ] **Clubs list page**
- [ ] **Club detail/edit page**
- [ ] **Platform stats dashboard**
- [ ] **Club onboarding invite flow**

---

## Phase 7: Testing & Polish ⏳

### 7.1 Backend Testing
- [ ] Unit tests for services
- [ ] Integration tests for API endpoints
- [ ] Webhook handler tests
- [ ] Database function tests

### 7.2 Frontend Testing
- [ ] Component tests
- [ ] Navigation flow tests
- [ ] Context/state tests

### 7.3 End-to-End Testing
- [ ] Complete booking flow (search → pay → confirm)
- [ ] Complete event flow (create → join → play → result)
- [ ] Club owner flow (setup → manage → view bookings)
- [ ] Payment flow with Stripe test mode

### 7.4 UI Polish
- [ ] Loading states on all screens
- [ ] Error handling on all screens
- [ ] Empty states
- [ ] Pull-to-refresh
- [ ] Keyboard handling
- [ ] Accessibility audit

### 7.5 Performance
- [ ] API response times <1s
- [ ] App launch time <3s
- [ ] Image optimization
- [ ] List virtualization

---

## Phase 8: First Club Onboarding ⏳

### 8.1 Pre-Launch
- [ ] Find pilot club partner
- [ ] Collect club data (courts, hours, pricing)
- [ ] Create production Stripe account
- [ ] Set up production environment

### 8.2 Club Setup
- [ ] Create club account via admin
- [ ] Configure all courts
- [ ] Set operating hours
- [ ] Configure pricing rules
- [ ] Test manual booking

### 8.3 Soft Launch
- [ ] Invite 5-10 test users
- [ ] Complete 10 real bookings
- [ ] Verify payout processing
- [ ] Collect feedback

### 8.4 Iterate
- [ ] Fix critical bugs
- [ ] Address UX feedback
- [ ] Prepare for wider launch

---

## Next Steps (Immediate Priority)

Based on your input, the immediate priority is **Admin Dashboard**:

1. **Set up admin web app authentication**
   - Login page with email/password
   - JWT token handling
   - Protected routes

2. **Build users management page**
   - List all users with search/filter
   - View user details
   - Edit user (role, level, etc.)

3. **Build clubs management page**
   - List all clubs with search
   - View club details with stats
   - Edit club settings
   - Send onboarding invites

4. **Build platform stats dashboard**
   - Total users, clubs, bookings
   - Revenue overview
   - Recent activity

Then, after admin dashboard:

5. **End-to-end testing**
   - Test complete booking flow with Stripe test mode
   - Test complete event flow
   - Verify webhooks working correctly

---

## Known Gaps & TODOs

### High Priority
- [ ] Payment sheet integration in mobile app
- [ ] Booking confirmation screen
- [ ] Admin dashboard authentication
- [ ] End-to-end payment testing

### Medium Priority
- [ ] Event filters in FindPlayersScreen
- [ ] Calendar view for club bookings
- [ ] Hours/pricing configuration UI
- [ ] Push notifications (Firebase)

### Low Priority (Post-MVP)
- [ ] Rankings/leaderboard design
- [ ] Chat/messaging
- [ ] Friend system
- [ ] Advanced analytics

---

## Document References

- [PRD.md](PRD.md) - Feature requirements
- [APP_FLOW.md](APP_FLOW.md) - User journeys
- [TECH_STACK.md](TECH_STACK.md) - Dependencies
- [BACKEND_STRUCTURE.md](BACKEND_STRUCTURE.md) - API details
- [progress.txt](progress.txt) - Current session status
