# CLAUDE.md — PadelTime Mobile App

> React Native (Expo) mobile app for padel court booking and public games.
> See also: [../CLAUDE.md](../CLAUDE.md) (root), [../BACKEND_STRUCTURE.md](../BACKEND_STRUCTURE.md) (API reference)

---

## Commands

```bash
npx expo start                    # Dev server (Expo Go)
npx tsc --noEmit --skipLibCheck   # Type check
npx expo export                   # Verify build compiles
npx expo run:ios                  # Native iOS build
npx expo run:android              # Native Android build
```

---

## Project Structure

```
mobile/
├── App.tsx                      # Entry: AppProvider > NavigationContainer > AppNavigator + SubmitScoreModal
├── src/
│   ├── components/              # Reusable UI (Button, Card, Input, Avatar, Badge, Section, PaymentCheckout)
│   ├── constants/theme.ts       # Design tokens: colors, spacing, typography, borderRadius
│   ├── contexts/                # React Context providers (Auth, User, Bookings, Events, Location, Onboarding)
│   │   └── AppProvider.tsx      # Nests all providers in correct order
│   ├── hooks/useApi.ts          # useApi / useApiOnMount helper hooks
│   ├── navigation/
│   │   ├── AppNavigator.tsx     # Root stack: onboarding + MainApp + CourtOwnerApp + modals
│   │   ├── PlayerTabNavigator.tsx    # 5 tabs: Home, FindPlayers, Courts, Leaderboard, Profile
│   │   └── CourtOwnerTabNavigator.tsx # 4 tabs: Dashboard, ManageCourts, Bookings, Settings
│   ├── screens/
│   │   ├── onboarding/          # Splash, Welcome, Login, CreateAccount, SkillLevel, etc.
│   │   ├── player/              # Home, Courts, CourtDetail, FindPlayers, CreateGame, MatchDetail, etc.
│   │   └── courtOwner/          # Dashboard, Bookings, ManageCourts, Settings (wired to API, deprioritized)
│   ├── services/
│   │   ├── api/                 # Axios-based API layer (auth, bookings, discovery, events, matchResults, user)
│   │   │   ├── client.ts        # Axios instance, token interceptor, error helpers
│   │   │   └── types.ts         # Backend-matching TypeScript types
│   │   └── payments/            # Dead code (stripe-react-native) — app uses WebView instead
│   └── types/index.ts           # Legacy frontend types — DO NOT USE, use services/api/types.ts
├── .env                         # EXPO_PUBLIC_API_URL, EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY, Google OAuth keys
├── app.json                     # Expo config: plugins, bundle IDs, EAS project ID
└── package.json                 # Expo SDK 54, React 19, React Native 0.81
```

---

## Key Patterns

### Theme
Always import from `../../constants/theme` (never hardcode colors/spacing):
```tsx
import { colors, spacing, typography, borderRadius } from '../../constants/theme';
```

### Screens
- Wrap in `SafeAreaView` with `flex: 1` and `backgroundColor: colors.background`
- Use `navigation: any` for props (known tech debt — no typed navigation yet)
- Modal screens use `slide_from_bottom` animation with vertical gesture dismiss
- Stack screens use `slide_from_right`

### API Calls
- Use service functions: `discoveryApi`, `bookingsApi`, `eventsApi`, `authApi`, `userApi`, `matchResultsApi`, `clubOwnerApi`
- Import from `../services/api` (barrel export)
- All services use the shared `apiClient` (Axios) which auto-attaches JWT from SecureStore
- Error extraction: `getErrorMessage(error)` from `../services/api/client`

### Auth
- JWT stored in `expo-secure-store` (key: `auth_token`)
- Axios request interceptor reads token on every request
- 401 response interceptor clears token automatically
- Access via `useAuth()` hook from `../contexts`
- Onboarding collects data in `pendingSignup` across multiple screens, creates account at phone verification step

### State Management
- **Context API** — 6 providers nested in `AppProvider`: Auth > User > Location > Bookings > Events > Onboarding
- No Redux/Zustand — pure React Context + useState
- Access via hooks: `useAuth()`, `useBookings()`, `useEvents()`, `useLocation()`, `useUser()`, `useOnboarding()`

### Payments
- **WebView-based Stripe** (`PaymentCheckout.tsx`) — NOT stripe-react-native SDK
- Backend creates PaymentIntent, returns `clientSecret`
- WebView loads Stripe.js, renders card element, calls `stripe.confirmCardPayment()`
- Result sent back via `window.ReactNativeWebView.postMessage()`
- Stripe publishable key: `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` from `.env`

### Navigation
- Root: `createNativeStackNavigator` (AppNavigator.tsx)
- Tabs: `createBottomTabNavigator` (PlayerTabNavigator, CourtOwnerTabNavigator)
- Icons: `@expo/vector-icons` Ionicons
- Route names: `Splash`, `Welcome`, `MainApp`, `CourtOwnerApp`, `CourtDetail`, `MatchDetail`, `CreateGame`, etc.

### Exports
- **Named exports only** (no default exports for screens/components) — mixing caused a white-page crash
- Barrel files (`index.ts`) in every directory

---

## Environment Variables

```bash
EXPO_PUBLIC_API_URL=http://localhost:3000          # Backend URL (ngrok for device testing)
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...     # Stripe publishable key
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=...               # Google OAuth (web)
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=...               # Google OAuth (iOS)
EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME=...              # Google OAuth redirect
```

Prefix with `EXPO_PUBLIC_` for client-side access. Uses `process.env.EXPO_PUBLIC_*`.

---

## Known Issues / Gotchas

1. **Two conflicting type systems** — `src/types/index.ts` (legacy prototyping types) vs `src/services/api/types.ts` (backend-matching). Always use `api/types.ts`. The legacy file is only used by LeaderboardScreen, FriendsScreen, SkillLevelScreen, UserTypeScreen.

2. **`services/payments/stripe.ts` is dead code** — Imports `@stripe/stripe-react-native` but the app actually uses `PaymentCheckout.tsx` (WebView). Don't touch this file; it should be deleted.

3. **`navigation: any` everywhere** — No typed navigation. Every screen uses `{ navigation: any }`. When adding screens, follow the same pattern for now.

4. **Hardcoded Athens coordinates** — `HomeScreen` and `CourtsScreen` fall back to `lat: 37.9838, lng: 23.7275` instead of using `useLocation()` context.

5. **Apple Sign-In is placeholder** — Shows `Alert("Coming Soon")` on WelcomeScreen. Backend supports it.

6. **Profile photo is local only** — `expo-image-picker` selects photo but URI is never uploaded to backend/storage.

---

## Backend API (Quick Reference)

The API client base URL is set via `EXPO_PUBLIC_API_URL`. All endpoints:

| Service | Endpoints | Mobile Status |
|---------|-----------|---------------|
| `authApi` | `/auth/phone/*`, `/auth/email/*`, `/auth/google`, `/auth/apple` | Wired |
| `discoveryApi` | `/clubs/nearby`, `/clubs/:id`, `/clubs/:id/courts`, `/courts/:id/slots` | Wired |
| `bookingsApi` | `/bookings/private`, `/bookings`, `/bookings/:id/cancel` | Wired |
| `eventsApi` | `/events`, `/events/:id/join`, `/events/:id/confirm-payment`, etc. | Wired |
| `matchResultsApi` | `/events/:id/match-results`, `/events/:id/match-result` | Wired |
| `userApi` | `/users/me`, `/users/profile`, `/users/leaderboard`, `/users/friends` | Partial (leaderboard/friends unused) |
| `clubOwnerApi` | `/club-owner/clubs/:id/*` (courts, hours, pricing, bookings, revenue, staff) | Wired (deprioritized) |

---

## Current Priority

**Focus: Player (normal user) screens and flows.** Court owner screens are wired to the API and functional — do NOT spend time on them unless explicitly asked.

Player flow priorities:
- **P0**: End-to-end Stripe payment flow, booking lifecycle (create → pay → confirm → cancel)
- **P0**: Event lifecycle (create → join → fill → confirm → result submission)
- **P1**: Apple Sign-In (required for App Store), BookingDetail screen
- **P1**: Private booking from CourtDetailScreen (slots shown but no Book action)
- **P2**: Event filters (level, gender, date) on FindPlayersScreen, photo upload, UI polish
- **P3**: Typed navigation, leaderboard/friends API, push notifications, i18n

## Remember

After completing any task, update [progress.txt](progress.txt) with:
- What was built
- What's working
- What's broken/blocked
- Next steps

This enables session continuity.

This is a PadelTime project: a padel/tennis court booking platform with a React Native (Expo) mobile app frontend (TypeScript) and a Node.js backend with PostgreSQL/PostGIS. The admin dashboard is a separate React/TypeScript web app.

Always check that database migrations are up to date before debugging data-related errors. Run `ls backend/migrations/` and compare against what's been applied. Unapplied migrations are a common root cause of crashes.

After making multi-file changes, verify the app compiles cleanly before reporting completion. For the admin dashboard: `cd admin && npm run build`. For the backend: `cd backend && npm run build`. For the mobile app: `cd mobile && npx expo export`.

When fixing UI bugs on Safari/iOS, test multiple approaches before reporting success. Safari has unique behavior with safe areas, viewport units, and background colors. Previous fixes required 3 attempts (e.g., safe area white background fix).

When implementing new features, always check for existing patterns in the codebase first. Use named exports consistently (not default exports) to match the existing convention — mixing caused a white-page crash.