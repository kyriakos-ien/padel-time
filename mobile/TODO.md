# PadelTime Mobile App - TODO

> Last updated: 2026-02-19
> MVP Goal: 1 real club with 10 completed bookings
> **Current focus: Player (normal user) screens and flows**

---

## Status Overview

| Area | Status | Notes |
|------|--------|-------|
| Onboarding flow | ~95% | Apple Sign-In placeholder, token validation + auto-login fixed |
| Player screens | ~85% | Auth, location, payment modal, event join all fixed |
| Court owner screens | ~70% | All 4 screens wired to real API (deprioritized) |
| API integration | ~90% | Player + court owner APIs wired |
| Payments (Stripe) | ~60% | WebView flow built + success modal, needs end-to-end test |
| UI polish | ~35% | Missing loading skeletons, pull-to-refresh, empty states |

---

## P0 - Critical (Blocking MVP)

### Completed

- [x] Fix SplashScreen auto-login
- [x] Fix token validation on relaunch
- [x] Athens coordinates hardcoded for testing
- [x] Add booking success modal
- [x] Fix mock `currentUser` in CreateGameScreen
- [x] Fix `joinEvent` returning placeholder
- [x] Fix TypeScript type drift
- [x] LeaderboardScreen "Coming Soon"
- [x] Wire court owner screens to real API (all 4 screens)

### Remaining

- [ ] **End-to-end Stripe payment test** — The WebView payment flow (PaymentCheckout.tsx) has never been tested with real Stripe test keys. Must verify: slot selection -> PaymentIntent -> WebView payment -> webhook -> booking confirmed.
- [ ] **Private booking from CourtDetailScreen** — Screen shows available slots but there's no "Book" action to create a private booking with payment. This is the core user flow.

---

## P1 - High Priority (Player flows)

### Booking Flow

- [ ] **BookingDetail screen** — Users can see bookings in HomeScreen but cannot tap to view details. Need a dedicated screen showing time, court, club, price, status, cancel option.
- [ ] **CourtsScreen date filtering** — Date chips are selectable but don't actually filter or refetch slots for the selected date.
- [ ] **My Bookings list** — Player needs a way to see all their upcoming and past bookings (not just the few shown on HomeScreen).

### Event Flow

- [ ] **Event filters on FindPlayersScreen** — API supports level, gender, date filters but the UI only has a client-side skill filter. Need filter chips or a filter sheet.
- [ ] **Event lifecycle testing** — Full flow: create -> join -> fill -> confirm -> submit result. Needs manual testing and bug fixes.

### Auth & Onboarding

- [ ] **Apple Sign-In** — WelcomeScreen shows `Alert("Coming Soon")`. Required for iOS App Store approval. Backend supports it (`/auth/apple`).
- [ ] **Fix forgot password** — LoginScreen has a "Forgot password?" button with no `onPress` handler.

---

## P2 - Medium Priority (UX polish)

### UI Polish

- [ ] **Pull-to-refresh** — Only HomeScreen has RefreshControl. Add to: FindPlayersScreen, CourtsScreen.
- [ ] **Empty states** — When no clubs, no events, no bookings are found, show helpful messages with action buttons.
- [ ] **Loading skeletons** — Replace plain ActivityIndicators with skeleton/shimmer placeholders.
- [ ] **Keyboard dismissal** — Forms don't dismiss keyboard on tap outside input fields.
- [ ] **Remove hardcoded image URLs** — HomeScreen uses external URLs that can break. Use local placeholder assets.

### Profile

- [ ] **Profile photo upload** — ProfileScreen picks an image but only stores local URI. Need to upload to Supabase Storage.

### Code Quality

- [ ] **Delete dead `services/payments/stripe.ts`** — Dead code that imports `@stripe/stripe-react-native`.
- [ ] **Consolidate duplicate type systems** — Migrate all imports to `api/types.ts`, delete legacy `types/index.ts`.
- [ ] **Fix `(event as any)` type casts** — Define proper types matching API response shapes.

---

## P3 - Low Priority (Post-MVP)

- [ ] Typed navigation props (`RootStackParamList`)
- [ ] Wire LeaderboardScreen to real API (when rankings feature is designed)
- [ ] Wire FriendsScreen to real API
- [ ] Push notifications (Firebase)
- [ ] Apple Pay / Google Pay
- [ ] Dark mode
- [ ] Multi-language (i18n)
- [ ] Chat/messaging between players

---

## Recommended Work Order

1. ~~**P0 fixes** (auth, location, payment confirmation, bugs)~~ — DONE
2. ~~**Court owner API wiring**~~ — DONE
3. **Private booking flow** (CourtDetailScreen -> payment -> confirmation) — core MVP flow
4. **End-to-end Stripe payment test** — verify the full payment pipeline
5. **BookingDetail screen + My Bookings** — users need to see/manage their bookings
6. **Event filters + lifecycle testing** — complete the social play experience
7. **Apple Sign-In** — required for App Store
8. **P2 UI polish** (pull-to-refresh, empty states, skeletons)
