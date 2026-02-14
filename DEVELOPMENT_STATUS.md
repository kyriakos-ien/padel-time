# PadelTime Development Status

**Last Updated:** 2026-01-23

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
| Leaderboard | Hidden for MVP | Coming Soon placeholder shown |
| User Profile | Working | Full backend integration with preferences |
| Ranking/Points | Hidden for MVP | No points system in MVP, all matches are friendly |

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

### SQL Files (in `server/backend/sql/`)

| File | Description |
|------|-------------|
| `000_drop_all.sql` | Drop all tables, types, functions - for clean reset |
| `001_complete_schema.sql` | Complete consolidated schema |
| `002_rls_policies.sql` | Row Level Security policies |
| `003_seed_dummy_data.sql` | Seed data for development (clubs, courts, slots, events) |
| `004_update_find_nearby_clubs.sql` | Migration to add lat/lng to find_nearby_clubs RPC |
| `005_add_date_of_birth.sql` | Migration to add date_of_birth column to users table |

### Key Tables
- `users` - Player accounts with email/phone auth, skill level (1-10), points, trust_score, date_of_birth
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
| PATCH | /users/me | Yes | Update profile (name, email, level, date_of_birth, preferences) |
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
EXPO_PUBLIC_EXPO_USERNAME=your-expo-username (required for Google OAuth redirect)
```

### Running the App

```bash
# Backend
cd server/backend
npm install
npm run dev

# Frontend
cd mobile
npx expo start
```

---

## Changelog

### 2026-01-23 (Session 14)
**Frontend Code Quality Audit - Critical Fixes**

Conducted comprehensive code quality audit of core user flows (auth, booking, payments). Fixed all 7 critical issues identified:

**1. Hardcoded Expo redirect URI** (`WelcomeScreen.tsx`):
- Previously hardcoded `@kyriakos_ien/PadelTime` in redirect URI
- Now uses `EXPO_PUBLIC_EXPO_USERNAME` env var and `Constants.expoConfig.slug`
- Fails gracefully with user-friendly error if not configured

**2. Hardcoded country code (+30)** (`PhoneVerificationScreen.tsx`):
- Added device locale detection using `expo-localization`
- Maps region codes to phone country codes (Greece primary market + common European countries)
- Falls back to +30 (Greece) if detection fails
- Added `getDefaultCountryCode()` function with `REGION_TO_PHONE_CODE` mapping

**3. Race conditions in payment flow** (`CreateGameScreen.tsx`, `MatchDetailScreen.tsx`):
- Added ref-based locks (`isPaymentInFlight`, `isJoinInFlight`) to prevent duplicate requests
- Refs provide immediate synchronous checks (vs async state updates)
- Extracted shared `initiatePayment()` function in CreateGameScreen

**4. Uncleared async operations / memory leaks** (`HomeScreen.tsx`, API services):
- Added `AbortController` pattern to HomeScreen with cleanup on unmount
- Updated `discovery.ts`, `events.ts`, `bookings.ts` to accept optional `signal` parameter
- API calls now properly cancelled when component unmounts
- Prevents "setState on unmounted component" warnings

**5. Silent slot fetching failures** (`CourtDetailScreen.tsx`):
- Added `slotsError` state to track slot fetch errors
- Shows user-friendly error message with cloud-offline icon
- Added "Retry" button to re-attempt fetch
- No longer shows misleading "No available slots" on network errors

**6. Payment amount validation** (`CreateGameScreen.tsx`, `MatchDetailScreen.tsx`):
- Added `validatePaymentAmount()` function in both screens
- Validates: is number, is positive, is finite, within reasonable limits
- CreateGameScreen: max €1000 per booking
- MatchDetailScreen: max €250 per player (€1000 / 4 players)
- Prevents processing invalid/zero/negative/NaN amounts

**7. Loading state cleanup** (`WelcomeScreen.tsx`):
- Removed redundant `setIsGoogleLoading(false)` calls before early returns
- Now relies solely on `finally` block for loading state reset
- Cleaner, more maintainable code pattern
- Added comments to clarify `finally` block handles cleanup

Dependencies:
- Added `expo-localization` for device locale detection

Files modified:
- `mobile/src/screens/onboarding/WelcomeScreen.tsx`
- `mobile/src/screens/onboarding/PhoneVerificationScreen.tsx`
- `mobile/src/screens/player/CreateGameScreen.tsx`
- `mobile/src/screens/player/MatchDetailScreen.tsx`
- `mobile/src/screens/player/CourtDetailScreen.tsx`
- `mobile/src/screens/player/HomeScreen.tsx`
- `mobile/src/services/api/discovery.ts`
- `mobile/src/services/api/events.ts`
- `mobile/src/services/api/bookings.ts`

### 2026-01-23 (Session 13)
**Help Screen & Contact Support Feature**

Frontend changes:
- **Created `HelpScreen.tsx`**:
  - FAQ page with expandable accordion sections
  - 4 categories: Account, Bookings, Payments, Matches
  - Each category has 3 common questions with answers
  - Expand/collapse animation on question tap
  - "Contact Support" button at bottom

- **Created `ContactSupportScreen.tsx`**:
  - Full support form with category selector, subject, and message fields
  - **Category dropdown** with 6 options: Account Issues, Booking Problems, Payment Issues, Technical Issues, Feature Request, Other
  - **Subject field** with 100 character limit
  - **Message field** with 2000 character limit and live character counter
  - **Screenshot attachments** - up to 3 images via camera or gallery
  - Form validation with alerts for missing required fields
  - **Send Email button** opens device email app with pre-filled content
  - Uses `expo-mail-composer` for email with attachment support

- **Updated navigation**:
  - Added `HelpScreen` and `ContactSupportScreen` routes to `AppNavigator.tsx`
  - Added exports to `mobile/src/screens/player/index.ts`

- **Connected Help buttons**:
  - `ProfileScreen.tsx` Help quick action now navigates to HelpScreen
  - `SettingsScreen.tsx` Help row now navigates to HelpScreen
  - `HelpScreen.tsx` "Contact Support" button navigates to ContactSupportScreen

Dependencies:
- Added `expo-mail-composer` package for email composition with attachments

### 2026-01-20 (Session 12)
**LocationSetupScreen - Auto-detect Location Feature**

Frontend changes:
- **Updated `LocationSetupScreen.tsx` with location permission and auto-detection**:
  - Requests foreground location permission via `expo-location` on screen load
  - Uses `getCurrentPositionAsync()` to get device coordinates
  - Uses `reverseGeocodeAsync()` to convert coordinates to city and country
  - Auto-fills location field with "City, Country" format
  - Shows loading indicator while fetching location
  - Button text changes to "Getting location..." during fetch
  - Handles permission denied with alert prompting user to enable in settings
  - Handles geocoding failures with fallback to manual entry
  - Error handling for location fetch failures

Note: `expo-location` package was already installed in dependencies.

**Signup Flow - Deferred Account Creation**

Changed the signup flow so that the account is only created in the database after successful phone verification (not immediately after entering email/password).

Flow changes:
- **Old flow**: CreateAccount (creates account) → SkillLevel (updates profile) → Location → PhoneVerification (links phone)
- **New flow**: CreateAccount (stores data) → SkillLevel (stores data) → Location (stores data) → PhoneVerification (creates account + links phone + saves profile)

Frontend changes:
- **Updated `AuthContext.tsx`**:
  - Added `PendingSignupData` interface to store signup data temporarily
  - Added `pendingSignup` state to track data during onboarding
  - Added `setPendingSignup()` to store initial signup data (email, password, name, gender)
  - Added `updatePendingSignup()` to add skill level and location during onboarding
  - Added `clearPendingSignup()` to reset pending data
  - Added `completeEmailSignUp()` which:
    1. Creates the account with email/password
    2. Links the phone number with OTP verification
    3. Updates profile with skill level if set
    4. Sets auth success and clears pending signup

- **Updated `CreateAccountScreen.tsx`**:
  - Now calls `setPendingSignup()` instead of `signUpWithEmail()`
  - Account is NOT created at this step
  - Button changed from "Create Account" to "Continue"

- **Updated `SkillLevelScreen.tsx`**:
  - Now calls `updatePendingSignup({ level })` instead of `updateProfile()`
  - Skill level is stored in pending data, not sent to API

- **Updated `LocationSetupScreen.tsx`**:
  - Now calls `updatePendingSignup({ location })` on continue
  - Location is stored in pending data

- **Updated `PhoneVerificationScreen.tsx`**:
  - Now calls `completeEmailSignUp()` with phone + OTP
  - This is where the account is actually created in the database
  - If phone verification fails, no account exists (clean state)

**Price Display Consistency Fix**

Fixed inconsistent price calculations across screens. All prices from the API are in cents and need to be converted to euros for display.

Frontend changes:
- **Fixed `FindPlayersScreen.tsx`**:
  - Changed `Math.ceil(priceTotal / 4 / 100)` to `Math.ceil(priceTotal / 100 / 4)`
  - Now consistent with HomeScreen's calculation order

Price handling standard:
- API returns `price_total` in **cents**
- All screens now use: `Math.ceil(price_total / 100 / 4)` for per-player price
- Order: convert cents to euros first, then divide by 4 players
- MatchDetailScreen stores `paymentAmount` in cents, converts to euros only for display

**HomeScreen "Create a match" Navigation Fix**

Frontend changes:
- **Fixed `HomeScreen.tsx`**:
  - "Create a match" button in empty Open Matches section now navigates to `CourtsScreen` instead of `CreateGameScreen`
  - This aligns with the user flow: users should first browse courts, select a time slot, then create a game
  - Changed `navigation.navigate('CreateGame')` to `navigation.navigate('Courts')`

### 2026-01-17 (Session 11)
**Profile Photo Upload Feature**

Frontend changes:
- **Added profile photo upload UI in `ProfileScreen.tsx`**:
  - Avatar is now tappable with camera badge indicator
  - Photo picker modal slides up from bottom with options:
    - **Take Photo** - Opens device camera
    - **Choose from Gallery** - Opens photo library
    - **Remove Photo** - Deletes current avatar (only shown if avatar exists)
  - Photos cropped to 1:1 aspect ratio before upload
  - Loading indicator while uploading
  - Permissions requested for camera and photo library access
  - Added all missing photo modal styles (overlay, content, options, buttons)

- **Added `expo-image-picker` package** (already in dependencies)

Backend changes:
- **Added `avatar_url` field to users table**:
  - Created migration `006_add_avatar_url.sql`
  - Nullable TEXT column for storing avatar URL

- **Updated `users.service.ts`**:
  - Added `avatar_url` to `UpdateProfileData` interface
  - Added `avatar_url` to update logic

- **Updated `users.controller.ts`**:
  - Added `avatar_url` to Zod schema with URL validation (max 2048 chars)

- **Updated frontend API types**:
  - Added `avatar_url` to `User` interface in `mobile/src/services/api/types.ts`

Note: Currently stores local URI for MVP. TODO: Implement Supabase Storage upload for production.

### 2026-01-16 (Session 10)
**MVP Simplification - Hidden Ranking/Points Features**

Frontend changes:
- **Hidden stats section in `ProfileScreen.tsx`**:
  - Commented out the stats card showing Matches, Win Rate, and Points
  - Commented out `fetchUserStats()` function and related state
  - Stats will be re-enabled when ranking system is implemented

- **Replaced `LeaderboardScreen.tsx` with Coming Soon placeholder**:
  - Shows trophy icon with "Coming Soon" message
  - Lists upcoming features: global/local rankings, points, challenges, badges
  - Original leaderboard implementation preserved as commented code at bottom of file

- **Hidden Match Type option in `CreateGameScreen.tsx`**:
  - Commented out Competitive/Friendly selector for open matches
  - All matches default to FRIENDLY (backend still accepts match_type but UI doesn't show it)
  - Match type selection will be re-enabled when ranking system is implemented

Note: All changes are UI-only. Backend still supports match_type field for future use.

### 2026-01-16 (Session 9)
**SettingsScreen Backend Integration**

Frontend changes:
- **Fully connected `SettingsScreen.tsx` to backend**:
  - Fetches user profile from AuthContext
  - Displays actual user data (name, email, phone, date of birth)
  - **Edit Name** - Modal with text input, splits into first_name/last_name
  - **Edit Email** - Modal with email keyboard
  - **Edit Date of Birth** - Native date picker (iOS spinner, Android default)
  - Phone number displayed but not editable (read-only)
  - All changes saved via `updateProfile()` API call

- **Added edit modals for profile fields**:
  - Generic `EditModal` component with text input
  - Date picker modal for iOS with Done/Cancel buttons
  - Native Android date picker integration
  - Loading indicators per field during save

- **Account actions connected to backend**:
  - **Logout** - Calls `logout()` from AuthContext, clears token, resets navigation
  - **Delete Account** - Calls `userApi.deleteAccount()` (soft delete), then logs out

- **Added `@react-native-community/datetimepicker` package** for date of birth picker

Backend changes:
- **Added `date_of_birth` field to users table**:
  - Nullable DATE column (user can set it later)
  - Created migration `005_add_date_of_birth.sql`

- **Updated `users.service.ts`**:
  - Added `date_of_birth` to `UpdateProfileData` interface
  - Added `date_of_birth` to update logic

- **Updated `users.controller.ts`**:
  - Added `date_of_birth` to Zod schema with YYYY-MM-DD format validation

- **Updated `User` type in `backend/src/types/database.ts`**:
  - Added `date_of_birth: string | null`

- **Updated frontend API types**:
  - Added `date_of_birth` to `User` interface in `mobile/src/services/api/types.ts`
  - Updated `UpdateProfileRequest` in `mobile/src/services/api/user.ts`
  - Updated `updateProfile()` signature in `AuthContext.tsx`

### 2026-01-16 (Session 8)
**MatchDetailScreen UI Improvements, Payment Confirmation Flow, FindPlayersScreen & CourtsScreen Map View**

Frontend changes:
- **Redesigned Players Section in `MatchDetailScreen.tsx`**:
  - Changed from vertical team columns to **horizontal row layout**
  - All 4 player slots now displayed in a single row: `[P1] [P2] VS [P3] [P4]`
  - Filled slots show player avatar and name with "Host" badge for creator
  - Empty slots show dashed circle with `+` icon

- **Made empty player spots clickable**:
  - Users can now click directly on an empty spot to join that team
  - When `canJoin` is true (user not already participant, event is OPEN):
    - Empty spots highlighted with primary color border
    - Shows "Join" text instead of "Open"
  - Clicking a spot triggers the payment confirmation flow for that team

- **Added Payment Confirmation Modal**:
  - New modal appears before Stripe checkout showing:
    - Club name and court
    - Date and time of match
    - Match duration
    - Selected team (Team 1 or Team 2)
    - Price summary (player's 1/4 share of court cost)
  - "Pay & Join" button proceeds to Stripe payment
  - "Cancel" button dismisses modal
  - Flow: Click empty spot → Payment confirmation → Stripe checkout → Success

- **Fixed backend data fetching**:
  - Fixed club/court data extraction to handle Supabase relation aliasing
  - Backend returns `clubs` and `courts`, frontend now checks both `club`/`clubs` and `court`/`courts`
  - Added fallback for price data from `bookings` object when not on `slot`
  - Fixed empty address display with proper string cleanup

Backend changes:
- **Relaxed skill level check in `joinEvent()` in `events.service.ts`**:
  - Previously required exact skill level match (`user.level === event.required_level`)
  - Now allows users within ±2 levels to join
  - Provides flexibility while maintaining skill-based matching
  - Error message now shows both required and user levels for clarity

- **Added `confirmJoinPayment()` function in `events.service.ts`**:
  - Called by frontend after Stripe payment succeeds
  - Updates payment status to 'SUCCEEDED'
  - Increments event's `slots_filled` and gender counters
  - Confirms event and booking when 4th player joins
  - Idempotent - safe to call multiple times

- **Added `POST /events/:id/confirm-payment` endpoint in `events.controller.ts`**:
  - Accepts `payment_intent_id` in request body
  - Ensures user is added to the match after payment

Frontend changes:
- **Added `confirmPayment()` method in `mobile/src/services/api/events.ts`**:
  - Calls new backend endpoint after Stripe payment succeeds

- **Updated `handlePaymentSuccess()` in `MatchDetailScreen.tsx`**:
  - Now calls `eventsApi.confirmPayment()` to update event counters
  - Stores `paymentIntentId` from join response for confirmation
  - Falls back gracefully if confirmation fails (webhook will handle it)

- **Updated `FindPlayersScreen.tsx` with backend integration**:
  - Connected to backend API via `eventsApi.getOpenEvents()`
  - Added loading state with ActivityIndicator
  - Added pull-to-refresh with RefreshControl
  - **Match cards now display real data**:
    - Club name from event's club relation
    - Date/time formatted from slot start_at
    - Price per player calculated from total price
    - Spots left (4 - slots_filled)
    - Skill level badge based on required_level
    - Creator name with avatar
  - **MVP: Players tab hidden**:
    - Tab UI commented out (code retained for future use)
    - Only "Open Matches" content displayed
    - Mock player data kept for future implementation
  - **Host badge** shows when current user is the event creator
  - Join button navigates to MatchDetailScreen for team selection
  - Filter by skill level and search by club/creator name working
  - Handles Supabase relation aliasing (`clubs` vs `club`)

- **Updated `CourtsScreen.tsx` with Map View**:
  - Added **list/map view toggle** button next to search bar
  - **Removed filter icon** from search input
  - **Map View** shows all courts on an interactive map:
    - Uses `react-native-maps` with Apple Maps (default provider)
    - Custom markers with tennis ball icons
    - Selected marker highlighted with different color
    - Callout tooltips show club name, address, availability
    - Bottom card overlay when marker selected
    - Navigation to CourtDetail on marker/card tap
  - **List View** unchanged - scrollable list of court cards
  - View toggle persists selected mode during session
  - Map centered on Athens (37.9838, 23.7275) as default region
  - Added `react-native-maps` package dependency

Backend changes:
- **Updated `discovery.service.ts` to return lat/lng coordinates**:
  - Added `parseWKBPoint()` function to parse PostGIS WKB (Well-Known Binary) hex format
  - `findNearbyClubs()` now extracts lat/lng from WKB location data returned by RPC
  - `fallbackNearbyClubsSearch()` extracts coordinates from GeoJSON location
  - Returns `lat`, `lng`, and `distance_km` for each club
  - Clubs sorted by distance from user's location

- **Created `004_update_find_nearby_clubs.sql` migration**:
  - Updates PostGIS `find_nearby_clubs` RPC function to return `lat` and `lng` directly
  - Uses `ST_Y()` and `ST_X()` to extract coordinates from geometry
  - Removes `location` blob from response (no longer needed)

- **Updated `Club` type in `mobile/src/services/api/types.ts`**:
  - Added optional `lat` and `lng` fields

Bug fixes:
- Fixed match details not showing correctly (club name, court name, address)
- Fixed price calculation using correct data source
- Fixed "Skill level does not match requirement" error when joining events
- Fixed user not being added to match after successful payment

### 2026-01-16 (Session 7)
**HomeScreen Open Matches & Event Viewing Fixes**

Backend changes:
- **Updated `getAvailableEvents()` in `events.service.ts`**:
  - Removed skill level filtering - now returns ALL open events
  - Previously only showed events matching user's exact skill level
  - Now shows all open games so users can see all available matches
  - Added `slot` data (start_at, end_at, price) to response
  - Added `creator` info (id, first_name, last_name) to response
  - Added `participants` list with user details

- **Added `getEventById()` function in `events.service.ts`**:
  - New function to fetch any event by ID
  - Returns event with slot, creator, participants, club, and court data
  - Used for viewing open events user hasn't joined yet

- **Updated `GET /events/:id` endpoint in `events.controller.ts`**:
  - Now uses `getEventById()` instead of `getMyEvents()`
  - Previously returned 404 for events user wasn't part of
  - Now allows viewing any event (open events are public)
  - Fixes "Event not found or you do not have access" error

Frontend changes:
- **Updated `HomeScreen.tsx` Open Matches section**:
  - Fixed creator identification logic:
    - Checks both `creator_user_id` and `creator.id` (Supabase relation aliasing)
    - Only marks as creator if both user ID and creator ID exist and match
  - Fixed club name display:
    - Handles both `club` and `clubs` from backend response
  - Shows "You're hosting" with Host badge for user's own events
  - Shows creator name with Join button for other users' events
  - Redesigned card layout matching FindPlayersScreen style

Bug fixes:
- Fixed all open matches showing as "You're hosting" (creator ID comparison issue)
- Fixed "Event not found" error when clicking on other users' matches
- Fixed club name not displaying (backend returns `clubs` not `club`)
- Fixed "TBD" time display (backend now returns slot data)

### 2026-01-15 (Session 6)
**ProfileScreen Backend Integration, HomeScreen & MatchDetailScreen Fixes**

Frontend changes:
- **Fully connected `MatchDetailScreen.tsx` to backend**:
  - Fetches event details via `eventsApi.getEvent(matchId)` for public games
  - Fetches booking details via `bookingsApi.getBooking(bookingId)` for private bookings
  - Added loading state with spinner
  - Added error state with retry button
  - Added pull-to-refresh
  - **Join Match functionality**:
    - Shows "Join Match" button for open events where user is not a participant
    - Team selection modal lets user choose Team 1 or Team 2
    - Integrates with `eventsApi.joinEvent()` and PaymentCheckout
    - Shows "You're in this match" indicator when already joined
  - **Cancel/Leave functionality**:
    - Participants can leave match via `eventsApi.cancelParticipation()`
    - Creators can cancel match via `eventsApi.creatorCancel()`
    - Shows refund information when cancelling
  - **Players display by team**:
    - Shows Team 1 vs Team 2 layout with player avatars
    - Empty spots shown with dashed avatar placeholder
    - "Host" badge on match creator
    - "You" displayed for current user
  - **Match info card** shows:
    - Club name as title, court name as subtitle
    - Date/time in blue box
    - Duration calculated from start/end times
    - Skill level badge, match type (Competitive/Friendly), gender rule tags
    - Private bookings show "Private Booking" tag

- Updated `HomeScreen.tsx` "My Upcoming Matches" section:
  - Now shows only confirmed upcoming matches:
    - **Private bookings** (confirmed, future)
    - **Full events** (4 players confirmed, future)
  - Fetches both `bookingsApi.getUpcomingBookings()` and `eventsApi.getMyEvents()`
  - Results sorted by start time
  - **Card layout updated**:
    - Club name displayed as title
    - Court name displayed as subtitle
    - "You" shown first in player names list, followed by other players
  - Private bookings show "Private" tag with "You" as player
  - Full events show "Confirmed" tag with sorted participant list

- Updated `HomeScreen.tsx` "Open Matches" section:
  - Now shows all open matches from any user (not just current user's events)
  - Fetches open matches via `eventsApi.getOpenEvents()` with location params
  - **Redesigned card layout** (matching FindPlayersScreen style):
    - Header: Club name + date/time + skill level badge
    - Middle: Spots left indicator + price per player
    - Footer: Organizer avatar + name + Join/Host indicator
  - **Creator vs other user distinction**:
    - If current user is the creator: shows "You're hosting" with "Host" badge (no Join button)
    - If other user is the creator: shows creator name + "Join" button
  - Join button navigates to MatchDetailScreen for team selection and payment

- Updated `backend/src/events/events.service.ts` - `getAvailableEvents()`:
  - Now returns `slot` data (start_at, end_at, price) for each event
  - Now returns `creator` info (first_name, last_name) for display
  - Now returns `participants` list with user details
  - Fixes "TBD" time display issue on HomeScreen

- Updated `ProfileScreen.tsx` with full backend integration:
  - Fetches user profile from `userApi.getProfile()`
  - Fetches user stats (matches played, win rate, points) from `userApi.getMyStats()`
  - Fetches match history from `eventsApi.getMyEvents()`
  - **Player preferences** (hand, court side, time) sync with backend via `updateProfile()`
  - **Debounced preference updates** - batches multiple changes into single API call (1 second delay)
  - Preference mapping functions convert between frontend/backend formats (e.g., 'left' ↔ 'LEFT')
  - Added `useFocusEffect` to refresh profile when returning from Settings screen
  - Added profile loading indicator during initial fetch
  - **Fixed logout** - now properly calls `logout()` from AuthContext to clear token and user state
  - Uses `navigation.reset()` to clear navigation stack on logout
  - All fetch functions wrapped in `useCallback` for consistency
  - Displays "Member since" date from user's `created_at` field
  - Recent matches section shows ended events with win/loss status and scores

Bug fixes:
- Logout now clears auth state (previously just navigated without clearing token)
- Profile data refreshes when navigating back from other screens

### 2026-01-15 (Session 5)
**Payment Flow Complete with Payment Method Selection**

Frontend changes:
- Fixed API response format mismatch between backend and frontend:
  - Updated `mobile/src/services/api/bookings.ts` to transform `payment_intent` to `payment.client_secret`
  - Updated `mobile/src/services/api/events.ts` to transform `payment_intent` to `payment.client_secret`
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
- Updated `mobile/src/services/api/auth.ts`:
  - Added `linkPhoneNumber()` API method
- Updated `mobile/src/services/api/user.ts`:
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

---

## Optional Enhancements

### In-App Support Ticket System
Replace email-based contact support with direct in-app form submission.

**Backend requirements:**
- `support_tickets` table (id, user_id, category, subject, message, status, created_at)
- `support_ticket_attachments` table for image uploads
- `POST /support/tickets` endpoint
- Supabase Storage bucket for attachments
- Email notification to support team (via Supabase Edge Function + Resend/SendGrid)

**Frontend changes:**
- Update `ContactSupportScreen.tsx` to call API instead of email composer
- Upload attachments to Supabase Storage before creating ticket
- Show success confirmation after submission

**Optional admin features:**
- Admin dashboard to view/manage tickets
- Reply functionality
- Status tracking (open, in_progress, resolved, closed)
