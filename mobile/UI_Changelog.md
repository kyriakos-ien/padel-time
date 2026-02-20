# UI Changelog — Mobile App

> Date: 2026-02-20
> Scope: P0 (functional UX) + P1 (visual inconsistencies) + P2 (polish & token standardization)

---

## P0 — Functional UX Fixes

### 1. Error states on tab screens

**Problem:** HomeScreen, CourtsScreen, and FindPlayersScreen silently swallowed API errors. Users saw blank content with no explanation or retry option.

**Fix:** Added `error` state + error UI (cloud-offline icon + message + retry button) to all 3 screens.

| File | Change |
|------|--------|
| `screens/player/HomeScreen.tsx` | Added `error` state, `setError` in catch block, error UI with retry |
| `screens/player/CourtsScreen.tsx` | Added `error` state, `setError` in catch block, error UI with header + retry |
| `screens/player/FindPlayersScreen.tsx` | Added `error` state, `setError` in catch block, inline error UI with retry |

### 2. Keyboard handling on form screens

**Problem:** LoginScreen, CreateAccountScreen, ProfileSetupScreen, CourtOwnerSetupScreen, and SettingsScreen were missing `keyboardShouldPersistTaps="handled"`. Users had to tap twice (once to dismiss keyboard, once to submit).

**Fix:** Added `keyboardShouldPersistTaps="handled"` to all ScrollViews on these screens.

| File | Change |
|------|--------|
| `screens/onboarding/LoginScreen.tsx` | Added `keyboardShouldPersistTaps="handled"` to ScrollView |
| `screens/onboarding/CreateAccountScreen.tsx` | Added `keyboardShouldPersistTaps="handled"` to ScrollView |
| `screens/onboarding/ProfileSetupScreen.tsx` | Added `keyboardShouldPersistTaps="handled"` to ScrollView |
| `screens/onboarding/CourtOwnerSetupScreen.tsx` | Added `keyboardShouldPersistTaps="handled"` to ScrollView |
| `screens/courtOwner/SettingsScreen.tsx` | Added `keyboardShouldPersistTaps="handled"` to ScrollView |

### 3. Back button touch targets

**Problem:** SubmitResultScreen and ConfirmResultScreen back buttons had ~32x32pt touch area (padding: spacing.xs only). Apple HIG requires 44x44pt minimum.

**Fix:** Changed to explicit `width: 40, height: 40` with centered content. Also fixed `headerSpacer` width from 24 to 40 to center the title properly.

| File | Change |
|------|--------|
| `screens/player/SubmitResultScreen.tsx` | `backButton`: 40x40 centered; `headerSpacer`: width 40 |
| `screens/player/ConfirmResultScreen.tsx` | `backButton`: 40x40 centered; `headerSpacer`: width 40 |

### 4. Text truncation to prevent overflow

**Problem:** 9 text elements across 5 screens could overflow with long club names, player names, or user names.

**Fix:** Added `numberOfLines={1}` to all affected Text elements.

| File | Elements fixed |
|------|---------------|
| `screens/player/HomeScreen.tsx` | `matchTitle` (x2), `playerNames` (x2), `openMatchCourt` |
| `screens/player/FindPlayersScreen.tsx` | `matchCourt` |
| `screens/player/MatchDetailScreen.tsx` | `courtName` |
| `screens/player/CreateGameScreen.tsx` | `summaryCourtName` |
| `screens/player/ProfileScreen.tsx` | `userName` |

---

## P1 — Visual Consistency Fixes

### 5. Standardized sub-screen header titles

**Problem:** 3 different typography styles used for sub-screen headers: `typography.h2` (tabs), `typography.h3` (some sub-screens), `typography.body + fontWeight 600` (other sub-screens).

**Fix:** Changed all sub-screen `headerTitle` styles from `typography.body + fontWeight 600` to `typography.h3`.

| File | Change |
|------|--------|
| `screens/player/FriendsScreen.tsx` | `headerTitle`: `typography.body` + `fontWeight: '600'` → `typography.h3` |
| `screens/player/AchievementsScreen.tsx` | Same |
| `screens/player/CreateGameScreen.tsx` | Same |
| `screens/player/MatchDetailScreen.tsx` | Same |

### 6. Standardized back button icon

**Problem:** SettingsScreen used `chevron-back` while every other screen used `arrow-back`.

**Fix:** Changed to `arrow-back`.

| File | Change |
|------|--------|
| `screens/player/SettingsScreen.tsx` | `chevron-back` → `arrow-back` |

### 7. Fixed header border color

**Problem:** SubmitResultScreen and ConfirmResultScreen used `colors.border` (heavy) for header `borderBottomColor`. All other sub-screens use `colors.borderLight`.

**Fix:** Changed to `colors.borderLight`.

| File | Change |
|------|--------|
| `screens/player/SubmitResultScreen.tsx` | Header `borderBottomColor`: `colors.border` → `colors.borderLight` |
| `screens/player/ConfirmResultScreen.tsx` | Header `borderBottomColor`: `colors.border` → `colors.borderLight` |

### 8. Fixed match card spacing

**Problem:** HomeScreen match cards used `marginBottom: spacing.sm` (8px) while FindPlayersScreen used `spacing.md` (16px) for the same content type.

**Fix:** Changed HomeScreen to `spacing.md`.

| File | Change |
|------|--------|
| `screens/player/HomeScreen.tsx` | `matchCard.marginBottom`: `spacing.sm` → `spacing.md` |

### 9. Fixed ProfileScreen section spacing

**Problem:** ProfileScreen used `marginBottom: spacing.md` (16px) for sections while every other screen used `spacing.lg` (24px).

**Fix:** Changed to `spacing.lg`.

| File | Change |
|------|--------|
| `screens/player/ProfileScreen.tsx` | `section.marginBottom`: `spacing.md` → `spacing.lg` |

---

## P2 — Polish & Token Standardization

### 10. Semantic color tokens in theme

**Problem:** Court owner screens and status indicators used hardcoded hex colors (`#DCFCE7`, `#166534`, `#FEF3C7`, `#92400E`, `#FEE2E2`, `#991B1B`, `#8B5CF6`) instead of theme tokens.

**Fix:** Added 8 semantic color tokens to `constants/theme.ts` and replaced all hardcoded references.

| Token | Hex | Usage |
|-------|-----|-------|
| `successLight` | `#DCFCE7` | Confirmed booking bg |
| `successDark` | `#166534` | Confirmed booking text |
| `warningLight` | `#FEF3C7` | Pending booking bg |
| `warningDark` | `#92400E` | Pending/warning text |
| `errorLight` | `#FEE2E2` | Cancelled booking bg |
| `errorDark` | `#991B1B` | Cancelled booking text |
| `accent` | `#8B5CF6` | Purple accent (dashboard) |
| `accentLight` | `#8B5CF615` | Purple accent bg |

| File | Change |
|------|--------|
| `constants/theme.ts` | Added 8 tokens to `colors` object |
| `screens/courtOwner/BookingsScreen.tsx` | 6 hardcoded hex → `colors.successLight/Dark`, `warningLight/Dark`, `errorLight/Dark` |
| `screens/courtOwner/DashboardScreen.tsx` | `#F59E0B` → `colors.warning`, `#8B5CF6` → `colors.accent`, light variants |

### 11. Standardized selection element borders

**Problem:** Selection elements (user type cards, gender pills, skill level options) used different `borderWidth` values: 1 (CreateAccount, PhoneVerification), 1.5 (nowhere), 2 (UserType, ProfileSetup).

**Fix:** Standardized all to `borderWidth: 1.5`.

| File | Change |
|------|--------|
| `screens/onboarding/UserTypeScreen.tsx` | `borderWidth`: 2 → 1.5 |
| `screens/onboarding/ProfileSetupScreen.tsx` | `borderWidth`: 2 → 1.5 |
| `screens/onboarding/CreateAccountScreen.tsx` | `borderWidth`: 1 → 1.5 |
| `screens/onboarding/PhoneVerificationScreen.tsx` | `borderWidth`: 1 → 1.5 |

### 12. Standardized empty state icons

**Problem:** Empty state icons varied in size (48 vs 64) and title styles across screens.

**Fix:** Standardized to 48px icons and `typography.h3` for titles.

| File | Change |
|------|--------|
| `screens/player/CourtsScreen.tsx` | Empty state icon: 64 → 48px |
| `screens/player/FindPlayersScreen.tsx` | `emptyStateTitle`: `typography.body + fontWeight 600` → `typography.h3` |
| `screens/player/FriendsScreen.tsx` | Added `emptyStateTitle` (`typography.h3`) + `emptyStateText` subtitle |

### 13. Tab bar magic numbers → theme tokens

**Problem:** Both tab navigators hardcoded `paddingTop: 4` and `fontSize: 12` instead of using theme tokens.

**Fix:** Imported `spacing` and `typography` tokens and replaced.

| File | Change |
|------|--------|
| `navigation/PlayerTabNavigator.tsx` | `paddingTop: 4` → `spacing.xs`, `fontSize: 12` → `typography.caption.fontSize` |
| `navigation/CourtOwnerTabNavigator.tsx` | Same |

### 14. Full-screen loading state (FindPlayersScreen)

**Problem:** Loading spinner was inside the ScrollView with only `paddingVertical` centering — not vertically centered on screen.

**Fix:** Extracted loading state to before ScrollView with `flex: 1` container for true full-screen centering.

| File | Change |
|------|--------|
| `screens/player/FindPlayersScreen.tsx` | Loading block extracted from ScrollView, `loadingContainer` gets `flex: 1` |

---

## Other Changes (this session)

### 10. Nearby courts card scroll (HomeScreen)

| Change | Detail |
|--------|--------|
| Removed card shadows | `courtCard`: added `shadowOpacity: 0, elevation: 0` |
| Edge-to-edge scroll | Added `courtsScrollView` style with `marginHorizontal: -spacing.lg`, `courtsScroll` with `paddingHorizontal: spacing.lg` |
| Separate section style | `courtsSection` with own `paddingHorizontal: spacing.lg` |

### 11. Private booking flow (CreateGameScreen)

| Change | Detail |
|--------|--------|
| Private mode | Accepts `bookingType: 'private'` param — hides Game Type toggle, gender section, auto-selects court if only 1 available |
| Header title | Shows "Book Court" in private mode, "Create Game" otherwise |
| CourtDetailScreen | Passes `bookingType: 'private'` + `preselectedCourtId`, hides "From" prefix when 1 court |

---

## Files Modified (24 total)

```
constants/theme.ts
navigation/PlayerTabNavigator.tsx
navigation/CourtOwnerTabNavigator.tsx
screens/player/HomeScreen.tsx
screens/player/CourtsScreen.tsx
screens/player/FindPlayersScreen.tsx
screens/player/CourtDetailScreen.tsx
screens/player/CreateGameScreen.tsx
screens/player/MatchDetailScreen.tsx
screens/player/ProfileScreen.tsx
screens/player/SettingsScreen.tsx
screens/player/FriendsScreen.tsx
screens/player/AchievementsScreen.tsx
screens/player/SubmitResultScreen.tsx
screens/player/ConfirmResultScreen.tsx
screens/onboarding/LoginScreen.tsx
screens/onboarding/CreateAccountScreen.tsx
screens/onboarding/ProfileSetupScreen.tsx
screens/onboarding/CourtOwnerSetupScreen.tsx
screens/onboarding/UserTypeScreen.tsx
screens/onboarding/PhoneVerificationScreen.tsx
screens/courtOwner/SettingsScreen.tsx
screens/courtOwner/BookingsScreen.tsx
screens/courtOwner/DashboardScreen.tsx
```
