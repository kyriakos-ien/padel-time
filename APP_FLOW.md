# PadelTime - App Flow Documentation

This document describes every user navigation path in the PadelTime app.

---

## Navigation Architecture

```
Root Stack (AppNavigator)
├── Onboarding Flow
│   ├── Splash
│   ├── Welcome
│   ├── UserType
│   ├── SkillLevel
│   ├── LocationSetup
│   ├── PhoneVerification
│   ├── Login
│   ├── CreateAccount
│   ├── ProfileSetup
│   └── CourtOwnerSetup
│
├── Player App (MainApp)
│   └── Tab Navigator
│       ├── Home
│       ├── FindPlayers
│       ├── Courts
│       ├── Leaderboard (disabled)
│       └── Profile
│
├── Court Owner App (CourtOwnerApp)
│   └── Tab Navigator
│       ├── Dashboard
│       ├── ManageCourts
│       ├── Bookings
│       └── Settings
│
└── Modal Screens (shared)
    ├── CourtDetail
    ├── MatchDetail
    ├── CreateGame
    ├── SubmitResult
    ├── ConfirmResult
    ├── Achievements
    ├── Friends
    ├── Settings
    ├── Help
    └── ContactSupport
```

---

## 1. Onboarding Flow

### 1.1 First Launch (New User)

```
App Opens
    ↓
[SplashScreen] - Check for stored auth token
    ↓ (no token)
[Welcome] - Value proposition, "Get Started" button
    ↓
[UserType] - Choose: "I'm a Player" or "I manage courts"
    ↓
[SkillLevel] - Select skill level 1-10 (for players)
    ↓
[LocationSetup] - Request location permission or enter manually
    ↓
[PhoneVerification] - Enter phone number → Receive OTP → Verify
    ↓
[ProfileSetup] - Enter name, gender (optional email)
    ↓
[MainApp] or [CourtOwnerApp] based on role
```

### 1.2 Returning User (Has Token)

```
App Opens
    ↓
[SplashScreen] - Check for stored auth token
    ↓ (token found, valid)
[MainApp] or [CourtOwnerApp] based on user role
```

### 1.3 Social Login (Apple/Google)

```
[Welcome] or [Login]
    ↓
Tap "Sign in with Apple/Google"
    ↓
Native auth flow (Face ID / Google popup)
    ↓ (new user)
[PhoneVerification] - Required to verify phone
    ↓
[ProfileSetup] (if missing info)
    ↓
[MainApp]

    ↓ (existing user)
[MainApp] - Directly logged in
```

### 1.4 Email Login (Legacy)

```
[Login]
    ↓
Enter email + password
    ↓
[MainApp] or [CourtOwnerApp]
```

---

## 2. Player Flows

### 2.1 Home Screen

**Entry**: Default tab after login

**Available Actions**:
- View upcoming bookings (cards)
- Quick actions: "Book Court" / "Find Game"
- View recommended games near you
- Pull to refresh

**Navigates To**:
- Tap booking → [MatchDetail]
- Tap "Book Court" → [Courts] tab
- Tap "Find Game" → [FindPlayers] tab
- Tap game card → [MatchDetail]

### 2.2 Discover & Book Court

```
[Courts] Tab
    ↓
Shows map + list of nearby courts
    ↓
Tap court card
    ↓
[CourtDetail] Modal
  - Club info, photos, amenities
  - Select date (date picker)
  - Available slots for that date
    ↓
Tap available slot
    ↓
Confirm booking details
  - Time, duration, price
    ↓
"Pay Now" button
    ↓
Stripe payment sheet
    ↓ (success)
Booking confirmed → Return to [Home]
Show confirmation alert

    ↓ (failure)
Show error message
Option to retry or cancel
```

### 2.3 Join Public Game

```
[FindPlayers] Tab
    ↓
Shows list of open games
  - Filter by: date, level, location, gender
    ↓
Tap game card
    ↓
[MatchDetail] Modal
  - Game details (when, where, who's in)
  - Skill level requirement
  - Price per player (total ÷ 4)
  - Spots remaining
    ↓
"Join Game" button
    ↓
Select team preference (if applicable)
    ↓
Stripe payment sheet (1/4 of total)
    ↓ (success)
Joined! Return to [Home] or [MatchDetail]
Push notification when game is full

    ↓ (failure)
Show error, option to retry
```

### 2.4 Create Public Game

```
[FindPlayers] Tab (or from Home)
    ↓
"Create Game" button
    ↓
[CreateGame] Modal
    ↓
Step 1: Select Club
  - List of nearby clubs
    ↓
Step 2: Select Court & Time
  - Available slots (date picker)
    ↓
Step 3: Game Settings
  - Gender rule: Mixed / Same gender
  - Match type: Competitive / Friendly
  - Invite partner (optional)
    ↓
"Create & Pay" button
    ↓
Stripe payment (1/4 of total)
    ↓ (success)
Game created → [MatchDetail]
Open for others to join

    ↓ (failure)
Error message, retry option
```

### 2.5 Cancel Participation

```
[MatchDetail] (user is participant)
    ↓
"Cancel My Spot" button
    ↓
Confirmation dialog
  - Shows refund eligibility (>24h = full, <24h = none)
    ↓
Confirm
    ↓
Refund processed (if eligible)
Spot reopens for others
Return to [FindPlayers]
```

### 2.6 Submit Match Result

```
[Home] - After game time has passed
    ↓
Banner: "Submit your match result"
    ↓
Tap banner
    ↓
[SubmitResult] Modal (blocking, can't dismiss)
    ↓
Select winner team
Enter scores (set 1, set 2, optional set 3)
    ↓
"Submit Result"
    ↓
Result submitted, pending confirmation
Other team gets notification to confirm
```

### 2.7 Confirm Match Result

```
Push notification: "Confirm match result"
    ↓
[ConfirmResult] Screen
    ↓
View submitted result
  - Teams, scores, winner
    ↓
"Confirm" or "Dispute"
    ↓ (confirm)
Result finalized
Stats updated
Points awarded (if competitive)

    ↓ (dispute)
Mark as disputed
Admin review required
```

### 2.8 Profile & Settings

```
[Profile] Tab
    ↓
View profile info
  - Avatar, name, skill level
  - Stats (matches, wins, streak)
    ↓
"Edit Profile" → inline editing
"Achievements" → [Achievements]
"Friends" → [Friends]
"Settings" → [Settings]
"Help" → [Help]
"Contact Support" → [ContactSupport]
"Log Out" → [Welcome]
```

---

## 3. Court Owner Flows

### 3.1 Club Setup (First Time)

```
[CourtOwnerSetup] (after onboarding)
    ↓
Enter club details
  - Name, address, description
  - Phone, email, website
  - Set location on map
    ↓
Add first court
  - Name, type (indoor/outdoor)
    ↓
Set operating hours
  - Per weekday: open/close times
    ↓
Set initial pricing
  - Base price per slot
    ↓
"Complete Setup"
    ↓
[CourtOwnerApp] Dashboard
```

### 3.2 Dashboard Overview

```
[Dashboard] Tab
    ↓
View key metrics
  - Today's bookings count
  - Revenue this week/month
  - Utilization rate
    ↓
Quick actions
  - "Add Court"
  - "View All Bookings"
  - "Manage Pricing"
```

### 3.3 Manage Courts

```
[ManageCourts] Tab
    ↓
List of all courts
  - Name, type, status (active/inactive)
    ↓
Tap court → Edit details
  - Name, type
  - Deactivate court
    ↓
"Add Court" button
    ↓
Enter court details
    ↓
Save → Court added
```

### 3.4 View & Manage Bookings

```
[Bookings] Tab
    ↓
Calendar view + list
  - Select date to filter
    ↓
See all bookings
  - Time, court, customer, status
    ↓
Tap booking → View details
  - Can cancel if needed
    ↓
"Add Walk-in" button
    ↓
Create manual booking
  - Select court, time
  - Enter customer name/phone
  - Optional notes
    ↓
Save → Booking created (no payment required)
```

### 3.5 Configure Pricing

```
[Settings] Tab → Pricing Rules
    ↓
List existing rules
  - Weekday, time range, price
    ↓
"Add Rule"
    ↓
Select parameters
  - Court (optional, all if blank)
  - Weekday (optional, all if blank)
  - Time range (start/end)
  - Price
    ↓
Save → Rule added
System uses most specific matching rule
```

### 3.6 Manage Staff

```
[Settings] Tab → Staff
    ↓
List current staff
  - Name, email, role
    ↓
"Invite Staff"
    ↓
Enter email
    ↓
Send invite → Staff receives email
Staff creates account → Has limited access
    ↓
"Remove" → Revoke access
```

### 3.7 View Revenue & Payouts

```
[Settings] Tab → Revenue
    ↓
View earnings
  - Gross bookings
  - Platform fees
  - Net revenue
    ↓
Weekly breakdown
    ↓
Payout history
  - Status: Pending / Paid / Failed
  - Stripe transfer ID
```

---

## 4. Error Handling Flows

### 4.1 Payment Failed

```
Payment attempt
    ↓ (Stripe error)
Show error message
  - "Payment failed. Please try again."
  - "Card declined. Use another card."
    ↓
Option: Retry or Cancel
    ↓ (retry)
Back to payment sheet

    ↓ (cancel)
Return to previous screen
Slot remains available
```

### 4.2 Slot No Longer Available

```
Select slot → Confirm booking
    ↓
Backend returns 409 Conflict
    ↓
Show message: "This slot was just booked"
    ↓
Refresh availability
Show updated slots
```

### 4.3 Network Error

```
Any API request
    ↓ (timeout or offline)
Show error: "Connection failed"
    ↓
"Retry" button
    ↓
Check connectivity before retry
```

### 4.4 Session Expired

```
Any authenticated request
    ↓ (401 Unauthorized)
Clear stored token
    ↓
Navigate to [Welcome]
Show: "Session expired. Please log in again."
```

---

## 5. Screen Inventory

### Onboarding Screens
| Screen | Route | File |
|--------|-------|------|
| Splash | Splash | `mobile/src/screens/onboarding/SplashScreen.tsx` |
| Welcome | Welcome | `mobile/src/screens/onboarding/WelcomeScreen.tsx` |
| User Type | UserType | `mobile/src/screens/onboarding/UserTypeScreen.tsx` |
| Skill Level | SkillLevel | `mobile/src/screens/onboarding/SkillLevelScreen.tsx` |
| Location Setup | LocationSetup | `mobile/src/screens/onboarding/LocationSetupScreen.tsx` |
| Phone Verification | PhoneVerification | `mobile/src/screens/onboarding/PhoneVerificationScreen.tsx` |
| Login | Login | `mobile/src/screens/onboarding/LoginScreen.tsx` |
| Create Account | CreateAccount | `mobile/src/screens/onboarding/CreateAccountScreen.tsx` |
| Profile Setup | ProfileSetup | `mobile/src/screens/onboarding/ProfileSetupScreen.tsx` |
| Court Owner Setup | CourtOwnerSetup | `mobile/src/screens/onboarding/CourtOwnerSetupScreen.tsx` |

### Player Screens
| Screen | Route | File |
|--------|-------|------|
| Home | Home | `mobile/src/screens/player/HomeScreen.tsx` |
| Find Players | FindPlayers | `mobile/src/screens/player/FindPlayersScreen.tsx` |
| Courts | Courts | `mobile/src/screens/player/CourtsScreen.tsx` |
| Leaderboard | Leaderboard | `mobile/src/screens/player/LeaderboardScreen.tsx` |
| Profile | Profile | `mobile/src/screens/player/ProfileScreen.tsx` |
| Court Detail | CourtDetail | `mobile/src/screens/player/CourtDetailScreen.tsx` |
| Match Detail | MatchDetail | `mobile/src/screens/player/MatchDetailScreen.tsx` |
| Create Game | CreateGame | `mobile/src/screens/player/CreateGameScreen.tsx` |
| Submit Result | SubmitResult | `mobile/src/screens/player/SubmitResultScreen.tsx` |
| Confirm Result | ConfirmResult | `mobile/src/screens/player/ConfirmResultScreen.tsx` |
| Achievements | Achievements | `mobile/src/screens/player/AchievementsScreen.tsx` |
| Friends | Friends | `mobile/src/screens/player/FriendsScreen.tsx` |
| Settings | Settings | `mobile/src/screens/player/SettingsScreen.tsx` |
| Help | Help | `mobile/src/screens/player/HelpScreen.tsx` |
| Contact Support | ContactSupport | `mobile/src/screens/player/ContactSupportScreen.tsx` |

### Court Owner Screens
| Screen | Route | File |
|--------|-------|------|
| Dashboard | Dashboard | `mobile/src/screens/courtOwner/DashboardScreen.tsx` |
| Manage Courts | ManageCourts | `mobile/src/screens/courtOwner/ManageCourtsScreen.tsx` |
| Bookings | Bookings | `mobile/src/screens/courtOwner/BookingsScreen.tsx` |
| Settings | Settings | `mobile/src/screens/courtOwner/SettingsScreen.tsx` |

---

## 6. Screen Transitions

| Transition | Animation | Duration |
|------------|-----------|----------|
| Splash → Welcome | fade | 400ms |
| Stack push (default) | slide_from_right | 300ms |
| Modal open | slide_from_bottom | 350ms |
| Modal close | slide_to_bottom | 300ms |
| Tab switch | none | instant |
| Main app entry | fade | 500ms |

---

## Document References

- [PRD.md](PRD.md) - Feature requirements
- [FRONTEND_GUIDELINES.md](FRONTEND_GUIDELINES.md) - UI component specs
- [BACKEND_STRUCTURE.md](BACKEND_STRUCTURE.md) - API endpoints for each flow
