# PadelTime Development Status

**Last Updated:** 2026-01-15

## Overview
PadelTime is a React Native mobile app for padel sports. Players can find matches, book courts, and track rankings. Court owners can manage their venues and bookings.

---

## Authentication Status

### Backend Auth Endpoints

| Endpoint | Status | Notes |
|----------|--------|-------|
| `POST /auth/phone/start` | Working | Send OTP via Twilio |
| `POST /auth/phone/verify` | Working | Verify OTP, create/login user |
| `POST /auth/phone/link` | Working | Link phone to existing authenticated user |
| `POST /auth/google` | Partially Working | Token verification works, but needs PKCE flow for mobile |
| `POST /auth/google/complete` | Working | Complete signup after phone verification |
| `POST /auth/apple` | Not Implemented | Placeholder only |
| `POST /auth/email/signup` | Working | Email/password signup |
| `POST /auth/email/login` | Working | Email/password login |

### Frontend Auth Screens

| Screen | Status | Notes |
|--------|--------|-------|
| WelcomeScreen | Working | Entry point with social login buttons |
| LoginScreen | Working | Email login integrated with backend |
| CreateAccountScreen | Working | Email signup integrated with backend |
| PhoneVerificationScreen | Working | Connected to AuthContext, sends OTP and verifies |
| SkillLevelScreen | Working | Saves skill level to database via API |
| LocationSetupScreen | Working | Uses device location (local only, not persisted) |

### Known Issues
- Google OAuth requires Web Client ID (iOS/Android native clients require PKCE flow - skipped for now)
- Apple Sign-In not implemented
- Phone country code hardcoded to +30 (Greece)
- **Dev Mode OTP**: In development, use code `123456` (no SMS sent due to Twilio geo restrictions)

---

## Feature Implementation Status

### Core Features

| Feature | Status | Notes |
|---------|--------|-------|
| User Registration (Email) | Working | Full signup flow with phone verification |
| User Login (Email) | Working | Full login flow |
| User Registration (Phone) | Working | Frontend and backend complete |
| Phone Linking | Working | Add phone to existing email account |
| User Registration (Google) | Partially Working | Web client only |
| User Registration (Apple) | Not Started | - |
| Skill Level Setup | Working | Saves to database during onboarding |
| Location Setup | Working | Device location for court filtering |
| Profile Update | Working | Update name, email, level, preferences |
| Court Browsing | Working | HomeScreen and CourtsScreen fetch from API |
| Court Booking | Working | CourtDetailScreen fetches club, courts, slots from API |
| Public Games (Events) | Working | HomeScreen shows open events from API |
| Match Results | In Progress | Submit/confirm flow |
| Leaderboard | UI Ready | - |
| User Profile | UI Ready | - |

### Backend Services

| Service | Status | Notes |
|---------|--------|-------|
| Auth Service | Working | Email, Phone, Phone Linking, Google |
| Users Service | Working | Profile CRUD with level support |
| Events Service | Working | Public game management |
| Match Results Service | Working | Score submission |
| Scheduler Jobs | Working | Deadline enforcement |
| Stripe Payments | Working | Payment flow complete with card saving |

---

## Database Schema

### SQL Files (in `backend/sql/`)

| File | Description |
|------|-------------|
| `000_drop_all.sql` | Drop all tables, types, functions - for clean reset |
| `001_complete_schema.sql` | Complete consolidated schema |
| `002_rls_policies.sql` | Row Level Security policies |

### Key Tables
- `users` - Player accounts with email/phone auth, skill level (1-10), points, trust_score
- `user_auth_identities` - Auth provider linkages (EMAIL, PHONE, GOOGLE, APPLE)
- `clubs` - Padel venues with PostGIS location
- `courts` - Individual courts per club
- `court_slots` - 90-minute time slots
- `bookings` - Private and public event bookings
- `events` - Public games (4 players)
- `event_participants` - Players in events with team assignment
- `match_results` - Score submissions and confirmations
- `payments` - Stripe payment records

---

## API Endpoints Summary

### Auth
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | /auth/email/signup | No | Create account with email/password |
| POST | /auth/email/login | No | Login with email/password |
| POST | /auth/phone/start | No | Send OTP to phone |
| POST | /auth/phone/verify | No | Verify OTP, create/login user |
| POST | /auth/phone/link | Yes | Link phone to existing user |
| POST | /auth/google | No | Google OAuth |
| POST | /auth/apple | No | Apple OAuth |

### Users
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | /users/me | Yes | Get current user profile |
| PATCH | /users/me | Yes | Update profile (name, email, level, preferences) |
| GET | /users/me/stats | Yes | Get user statistics |
| DELETE | /users/me | Yes | Soft delete account |
| GET | /users/leaderboard | Yes | Get leaderboard |
| GET | /users/:id | Yes | Get public profile |

---

## Environment Setup

### Required Environment Variables

```env
# Backend (.env)
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=xxx
JWT_SECRET=your-secret-key
TWILIO_ACCOUNT_SID=xxx
TWILIO_AUTH_TOKEN=xxx
TWILIO_PHONE_NUMBER=+1xxx
GOOGLE_CLIENT_ID=xxx (optional)
STRIPE_SECRET_KEY=xxx (optional)
STRIPE_WEBHOOK_SECRET=xxx (optional)

# Frontend (.env)
EXPO_PUBLIC_API_URL=http://localhost:3000
EXPO_PUBLIC_GOOGLE_CLIENT_ID=xxx (optional)
```

### Running the App

```bash
# Backend
cd backend
npm install
npm run dev

# Frontend
npx expo start
```

---

## Changelog

### 2026-01-15 (Session 5)
**Payment Flow Complete with Payment Method Selection**

Frontend changes:
- Fixed API response format mismatch between backend and frontend:
  - Updated `src/services/api/bookings.ts` to transform `payment_intent` to `payment.client_secret`
  - Updated `src/services/api/events.ts` to transform `payment_intent` to `payment.client_secret`
  - Backend returns `payment_intent` object, frontend now correctly extracts `client_secret`

- Updated `CreateGameScreen.tsx` with complete payment flow:
  - Added **Payment Review modal** matching the design mockup:
    - Shows venue name and court details
    - **Extras section** with editable racket rental counter
    - **Price Summary** showing court booking + rentals + total
    - **Payment Method section** with selectable options
  - Added **Payment Method selection**:
    - **Apple Pay** option (iOS only) with radio button selection
    - **Saved Card** option showing card brand, last 4 digits, expiry
    - **Add Payment Method** button opens selection modal
  - Added **Add Payment Method modal**:
    - Apple Pay - sets as preferred payment method
    - Credit/Debit Card - opens Stripe checkout to add card
    - Remove Saved Card - deletes saved card from device
  - **Card persistence** using AsyncStorage:
    - Cards saved locally after successful payment
    - Auto-loaded on screen mount
    - Card details (last4, brand, expiry) stored for display
  - Pay button disabled until payment method selected

- Updated `PaymentCheckout.tsx` with better error handling:
  - Added console logging for debugging
  - Shows error state with message if Stripe key missing or client secret invalid
  - Added WebView error and HTTP error handlers

Dependencies:
- Added `@react-native-async-storage/async-storage` for local card storage

### 2026-01-14 (Session 4)
**Court Booking UX Improvements & Backend Integration**

Frontend changes:
- Updated `CourtDetailScreen.tsx`:
  - **Removed court selector** - users now select court on CreateGameScreen
  - Shows **aggregated time slots** across all courts at the venue
  - A time slot is "available" if ANY court has that slot free
  - Shows availability count (e.g., "2/4" courts available at each time)
  - Shows "Full" for times when all courts are booked
  - Passes `availableSlots` array and `courts` array to CreateGameScreen

- Updated `CreateGameScreen.tsx`:
  - Receives `availableSlots` and `courts` from CourtDetailScreen
  - **Court selection now happens here** instead of CourtDetailScreen
  - Shows available courts for the selected time slot with prices
  - Unavailable courts are greyed out
  - Price updates dynamically based on selected court
  - **Removed "Your Position" team selector section**
  - **Connected to backend API**:
    - Private bookings call `createBooking()` via BookingsContext
    - Open matches call `createEvent()` via EventsContext
    - Both return Stripe `clientSecret` for PaymentCheckout
  - Removed unused custom payment review modal (using Stripe PaymentCheckout directly)
  - Maps gender options to API gender rules (MIXED/SAME_GENDER)
  - Maps match type to API (COMPETITIVE/FRIENDLY)

### 2026-01-14 (Session 3)
**Court Discovery Frontend Integration**

Frontend changes:
- Updated `HomeScreen.tsx`:
  - Now fetches nearby clubs from `discoveryApi.getNearbyClubs()`
  - Shows open events from `eventsApi.getOpenEvents()`
  - Shows user's upcoming matches from `eventsApi.getMyEvents()`
  - Added pull-to-refresh functionality
  - Displays user's first name from AuthContext
  - Proper loading and empty states
  - Uses Athens center as default location (37.9838, 23.7275)

- Updated `CourtsScreen.tsx`:
  - Now fetches clubs from `discoveryApi.getNearbyClubs()`
  - Added search filtering by name, city, or address
  - Added pull-to-refresh functionality
  - Proper loading and empty states
  - Navigates to CourtDetail with `clubId`

- Updated `CourtDetailScreen.tsx`:
  - Fetches club details from `discoveryApi.getClub(clubId)`
  - Fetches courts for club from `discoveryApi.getClubCourts(clubId)`
  - Fetches time slots from `discoveryApi.getCourtSlots(courtId)`
  - Date selector for next 7 days
  - Shows available/booked slots with prices
  - Passes booking details to CreateGame screen

Database:
- Created `003_seed_dummy_data.sql` with:
  - 5 clubs in Athens area with PostGIS locations
  - 16 courts (mix of indoor/outdoor)
  - Time slots for next 14 days (~85% available, 10% booked, 5% held)
  - 8 sample public events

### 2026-01-13 (Session 2)
**Email Signup + Phone Verification Flow Completed**

Backend changes:
- Added `level` field to profile update schema in `users.controller.ts` and `users.service.ts`
- Added `verifyAndLinkPhone()` function to `auth.service.ts` for linking phone to existing users
- Added `POST /auth/phone/link` endpoint to `auth.controller.ts`

Frontend changes:
- Updated `AuthContext.tsx`:
  - Added `updateProfile()` method for profile updates
  - Added `linkPhoneNumber()` method for phone verification
  - Updated `refreshUser()` to actually fetch profile
- Updated `SkillLevelScreen.tsx`:
  - Now calls `updateProfile({ level })` to save skill level to database
  - Maps skill levels to numeric values (beginner=2, intermediate=4, advanced=7, professional=9)
- Updated `PhoneVerificationScreen.tsx`:
  - Connected to AuthContext
  - Calls `sendOtp()` to send verification code
  - Calls `linkPhoneNumber()` to verify and link phone
  - Shows loading states and error alerts
- Updated `src/services/api/auth.ts`:
  - Added `linkPhoneNumber()` API method
- Updated `src/services/api/user.ts`:
  - Added `level` to `UpdateProfileRequest`

Database:
- Created consolidated SQL files in `backend/sql/`:
  - `000_drop_all.sql` - Clean database reset
  - `001_complete_schema.sql` - Full schema
  - `002_rls_policies.sql` - RLS policies (using `public.current_user_id()`)

### 2026-01-13 (Session 1)
**Email Authentication Implementation**
- Created database migration `002_add_email_auth.sql`
- Added `signUpWithEmail()` and `loginWithEmail()` backend functions
- Added email auth endpoints
- Updated frontend with email auth integration
- Updated CreateAccountScreen with gender selection

---

## Next Steps

1. ~~**Test court booking flow**~~: ✅ Complete - Payment Review modal with payment method selection
2. ~~Test Stripe payment integration~~: ✅ Working - WebView-based Stripe checkout with card saving
3. Implement Apple Sign-In
4. Add password reset flow
5. Complete match results submission/confirmation flow
6. Fetch actual card details from Stripe after payment (currently using placeholder)
