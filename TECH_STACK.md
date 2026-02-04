# PadelTime - Tech Stack

This document lists every package, dependency, and tool with exact versions.

---

## Frontend (React Native)

### Core Framework
| Package | Version | Purpose |
|---------|---------|---------|
| react | 19.1.0 | UI library |
| react-native | 0.81.5 | Mobile framework |
| expo | ~54.0.31 | Development platform |
| typescript | ~5.9.2 | Type safety |

### Navigation
| Package | Version | Purpose |
|---------|---------|---------|
| @react-navigation/native | ^7.1.26 | Navigation core |
| @react-navigation/native-stack | ^7.9.0 | Stack navigator |
| @react-navigation/bottom-tabs | ^7.9.0 | Tab navigator |
| react-native-screens | ~4.16.0 | Native screen containers |
| react-native-safe-area-context | ^5.6.2 | Safe area handling |

### UI & Animation
| Package | Version | Purpose |
|---------|---------|---------|
| react-native-reanimated | ~4.1.1 | Animations |
| @expo/vector-icons | ^15.0.3 | Icon library (Ionicons) |
| expo-linear-gradient | ^15.0.8 | Gradient backgrounds |
| react-native-webview | 13.15.0 | Web content display |

### Maps & Location
| Package | Version | Purpose |
|---------|---------|---------|
| react-native-maps | 1.20.1 | Map display |
| expo-location | ~19.0.8 | Location services |

### Payments
| Package | Version | Purpose |
|---------|---------|---------|
| @stripe/stripe-react-native | 0.50.3 | Stripe SDK |

### Authentication
| Package | Version | Purpose |
|---------|---------|---------|
| expo-auth-session | ~7.0.10 | OAuth flows |
| expo-web-browser | ~15.0.10 | OAuth browser |
| expo-crypto | ~15.0.8 | Cryptographic functions |

### Storage & Data
| Package | Version | Purpose |
|---------|---------|---------|
| @react-native-async-storage/async-storage | ^2.2.0 | Local storage |
| expo-secure-store | ~15.0.8 | Secure token storage |
| expo-file-system | ~19.0.21 | File operations |
| axios | ^1.6.0 | HTTP client |

### Utilities
| Package | Version | Purpose |
|---------|---------|---------|
| @react-native-community/datetimepicker | 8.4.4 | Date/time picker |
| expo-clipboard | ~8.0.8 | Clipboard access |
| expo-image-picker | ~17.0.10 | Image selection |
| expo-localization | ~17.0.8 | i18n support |
| expo-mail-composer | ~15.0.8 | Email composition |
| expo-status-bar | ~3.0.9 | Status bar control |
| expo-updates | ~29.0.16 | OTA updates |
| react-native-worklets | 0.5.1 | Worklet runtime |

### Web Support
| Package | Version | Purpose |
|---------|---------|---------|
| react-dom | 19.1.0 | React DOM |
| react-native-web | ^0.21.0 | Web compatibility |

### Development
| Package | Version | Purpose |
|---------|---------|---------|
| babel-preset-expo | ^54.0.9 | Babel config |
| @types/react | ~19.1.0 | TypeScript types |

---

## Backend (Node.js)

### Core Framework
| Package | Version | Purpose |
|---------|---------|---------|
| express | ^4.18.2 | Web framework |
| typescript | ^5.3.3 | Type safety |
| dotenv | ^16.3.1 | Environment variables |

### Database
| Package | Version | Purpose |
|---------|---------|---------|
| @supabase/supabase-js | ^2.39.3 | Supabase client |
| pg | ^8.11.3 | PostgreSQL client |

### Authentication
| Package | Version | Purpose |
|---------|---------|---------|
| jsonwebtoken | ^9.0.2 | JWT tokens |
| bcrypt | ^5.1.1 | Password hashing |
| twilio | ^4.20.0 | SMS/OTP |
| firebase-admin | ^12.0.0 | Firebase integration |
| google-auth-library | ^10.5.0 | Google OAuth verification |

### Payments
| Package | Version | Purpose |
|---------|---------|---------|
| stripe | ^14.11.0 | Stripe API |

### Validation & Security
| Package | Version | Purpose |
|---------|---------|---------|
| zod | ^3.22.4 | Schema validation |
| cors | ^2.8.5 | CORS middleware |
| helmet | ^7.1.0 | Security headers |

### Logging & Jobs
| Package | Version | Purpose |
|---------|---------|---------|
| winston | ^3.11.0 | Logging |
| node-cron | ^3.0.3 | Scheduled jobs |

### Development
| Package | Version | Purpose |
|---------|---------|---------|
| tsx | ^4.7.0 | TypeScript runner |
| prettier | ^3.1.1 | Code formatting |
| eslint | ^8.56.0 | Linting |

### Testing
| Package | Version | Purpose |
|---------|---------|---------|
| jest | ^29.7.0 | Test framework |
| ts-jest | ^29.1.1 | TypeScript Jest |
| supertest | ^6.3.3 | HTTP testing |

---

## Database (PostgreSQL)

### Extensions
| Extension | Purpose |
|-----------|---------|
| uuid-ossp | UUID generation |
| postgis | Geographic/spatial queries |
| citext | Case-insensitive text |

### Configuration
| Setting | Value |
|---------|-------|
| Provider | Supabase |
| Version | PostgreSQL 15+ |
| PostGIS | 3.3+ |

---

## External Services

### Supabase
- **URL**: `SUPABASE_URL` (env)
- **Keys**: `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`
- **Usage**: Database, real-time (planned), storage (planned)

### Stripe
- **API Version**: 2024-12-18.acacia
- **SDK**: ^14.11.0
- **Keys**: `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`
- **Products**: Payment Intents, Refunds, Connect (payouts)

### Twilio
- **SDK**: ^4.20.0
- **Keys**: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`
- **Usage**: SMS OTP verification

### Apple Sign-In
- **Bundle ID**: App bundle identifier
- **Keys**: Team ID, Key ID, Private Key
- **Verification**: Server-side token validation

### Google Sign-In
- **SDK**: google-auth-library ^10.5.0
- **Keys**: `GOOGLE_CLIENT_ID`
- **Verification**: ID token validation

### Firebase (Planned)
- **SDK**: firebase-admin ^12.0.0
- **Usage**: Push notifications

---

## Development Environment

### Required Tools
| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | 18.x+ | Runtime |
| npm | 9.x+ | Package manager |
| Expo CLI | Latest | Mobile development |
| iOS Simulator | Xcode 15+ | iOS testing |
| Android Studio | Latest | Android testing |
| PostgreSQL | 15+ | Local database (optional) |

### IDE Setup
| Tool | Extensions |
|------|------------|
| VS Code | ESLint, Prettier, TypeScript |
| Cursor | Same as VS Code |

### Environment Variables

#### Frontend (.env)
```
EXPO_PUBLIC_API_URL=http://localhost:3000
EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
```

#### Backend (.env)
```
# Server
PORT=3000
NODE_ENV=development

# Database
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
SUPABASE_ANON_KEY=eyJ...

# Auth
JWT_SECRET=your-secret-key
JWT_EXPIRES_IN=7d

# Stripe
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PLATFORM_FEE_BPS=1000

# Twilio
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=+1...

# Google
GOOGLE_CLIENT_ID=xxx.apps.googleusercontent.com

# Development
DEV_MODE=true
```

---

## Build & Deploy

### Frontend Build
```bash
# Development
npx expo start

# iOS build
npx expo build:ios
# or with EAS
eas build --platform ios

# Android build
npx expo build:android
# or with EAS
eas build --platform android
```

### Backend Build
```bash
# Development
npm run dev

# Production build
npm run build
npm start

# Docker (if applicable)
docker build -t padeltime-backend .
docker run -p 3000:3000 padeltime-backend
```

### Type Checking
```bash
# Frontend
npx tsc --noEmit --skipLibCheck

# Backend
cd backend && npx tsc --noEmit
```

### Testing
```bash
# Backend tests
cd backend && npm test

# Watch mode
cd backend && npm test -- --watch
```

---

## Version Compatibility Notes

1. **React 19.1.0** - Latest stable, requires React Native 0.81+
2. **Expo SDK 54** - Requires React Native 0.81.x
3. **React Navigation 7** - Breaking changes from v6 (use native-stack)
4. **Stripe SDK 0.50** - Requires Expo SDK 54+
5. **TypeScript 5.9** - Frontend uses latest features
6. **TypeScript 5.3** - Backend pinned for stability

---

## Document References

- [FRONTEND_GUIDELINES.md](FRONTEND_GUIDELINES.md) - UI patterns
- [BACKEND_STRUCTURE.md](BACKEND_STRUCTURE.md) - API architecture
- [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) - Build sequence
