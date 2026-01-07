# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

PadelTime is a React Native mobile app (similar to Playtomic) for padel sports. It allows players to find matches, book courts, and track rankings. Court owners can manage their venues and bookings.

## Development Commands

```bash
# Start development server
npx expo start

# Run on iOS simulator
npx expo start --ios

# Run on Android emulator
npx expo start --android

# Type check
npx tsc --noEmit --skipLibCheck
```

## Architecture

### Tech Stack
- **Framework**: React Native with Expo SDK 54
- **Navigation**: React Navigation (native-stack + bottom-tabs)
- **Styling**: React Native StyleSheet with theme constants
- **Language**: TypeScript

### Project Structure

```
src/
├── components/       # Reusable UI components (Button, Card, Avatar, Badge, Input, Section)
├── constants/        # Theme configuration (colors, spacing, typography, borderRadius)
├── navigation/       # Navigation setup
│   ├── AppNavigator.tsx        # Root stack navigator (onboarding + main flows)
│   ├── PlayerTabNavigator.tsx  # Player bottom tabs
│   └── CourtOwnerTabNavigator.tsx  # Court owner bottom tabs
├── screens/
│   ├── onboarding/   # Auth & setup screens (Splash, Welcome, SkillLevel, etc.)
│   ├── player/       # Player screens (Home, Courts, FindPlayers, Leaderboard, Profile, etc.)
│   └── courtOwner/   # Court owner screens (Dashboard, ManageCourts, Bookings, Settings)
└── types/            # TypeScript type definitions
```

### Navigation Flow

1. **Onboarding**: Splash → Welcome → SkillLevel → LocationSetup → PhoneVerification → Login
2. **Player App** (MainApp): Bottom tabs with Home, Find Players, Courts, Leaderboard, Profile
3. **Court Owner App** (CourtOwnerApp): Bottom tabs with Dashboard, Manage Courts, Bookings, Settings
4. **Detail Screens**: CourtDetail, MatchDetail, CreateGame, Achievements, Friends (modal-style, slide from bottom)

### Theming

All styling uses centralized theme from `src/constants/theme.ts`:
- `colors` - Color palette (primary blue, secondary green, backgrounds, text variants)
- `spacing` - Consistent spacing scale (xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48)
- `borderRadius` - Border radius scale (sm: 8, md: 12, lg: 16, xl: 24)
- `typography` - Text styles (h1, h2, h3, body, bodySmall, caption, button)

### User Types

The app supports two user types defined in `src/types/index.ts`:
- `player` - End users who book courts and play matches
- `courtOwner` - Venue managers who list courts and manage bookings

### Key Patterns

- Screens use `SafeAreaView` with consistent header patterns
- Bottom sheets implemented with React Native `Modal` + `Animated` API
- Screen transitions use native-stack animations (slide_from_bottom for modals, slide_from_right for navigation)
- All components import theme constants directly from `../../constants/theme`
