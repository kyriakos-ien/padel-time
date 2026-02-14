# PadelTime Testing Guide

Complete guide for testing the PadelTime app - backend and frontend.

## 📋 Prerequisites

Before testing, ensure you have:

- ✅ **Node.js 18+** installed (`node --version`)
- ✅ **npm** or **yarn** installed
- ✅ **Supabase account** with a project created
- ✅ **PostgreSQL with PostGIS** (via Supabase)
- ⚠️ **Stripe account** (test mode is fine for development)
- ⚠️ **Twilio account** (optional - OTP bypass available in dev mode)
- ⚠️ **Expo Go app** installed on your phone (for mobile testing)
- ⚠️ **iOS Simulator** or **Android Emulator** (for simulator testing)

---

## 🔧 Backend Setup

### Step 1: Install Dependencies

```bash
cd server/backend
npm install
```

### Step 2: Configure Environment Variables

```bash
# Copy the example file
cp .env.example .env

# Edit .env with your credentials
# Required minimum:
# - SUPABASE_URL
# - SUPABASE_SERVICE_ROLE_KEY  
# - SUPABASE_ANON_KEY
# - JWT_SECRET (any random string for development)
# - STRIPE_SECRET_KEY (test key is fine)
# - STRIPE_WEBHOOK_SECRET (optional for testing)
```

**Minimum `.env` for Testing:**

```env
# Supabase (Required)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
SUPABASE_ANON_KEY=your-anon-key

# JWT (Required - use any random string for dev)
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production

# Stripe (Required for payments - use test keys)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_... # Optional for testing

# Optional - can use defaults
STRIPE_PLATFORM_FEE_BPS=1000
DEFAULT_SEARCH_RADIUS_KM=20
SLOT_HOLD_DURATION_MINUTES=10
SLOT_GENERATION_DAYS_AHEAD=30

# Twilio (Optional - OTP bypass works without this)
# TWILIO_ACCOUNT_SID=AC...
# TWILIO_AUTH_TOKEN=...
# TWILIO_PHONE_NUMBER=+...
```

### Step 3: Set Up Database

**Option A: Using Supabase Dashboard (Recommended)**

1. Go to your Supabase project dashboard
2. Navigate to **SQL Editor**
3. Run migrations in order:
   - Copy contents of `server/backend/migrations/001_initial_schema.sql` and run
   - Copy contents of `server/backend/migrations/002_helper_functions.sql` and run
   - Copy contents of `server/backend/migrations/003_add_team_to_event_participants.sql` and run

**Option B: Using psql (if you have direct database access)**

```bash
# Set your database URL
export DATABASE_URL="postgresql://user:password@host:port/database"

# Run migrations
psql $DATABASE_URL -f migrations/001_initial_schema.sql
psql $DATABASE_URL -f migrations/002_helper_functions.sql
psql $DATABASE_URL -f migrations/003_add_team_to_event_participants.sql
```

### Step 4: Seed Test Data

```bash
# Run the seed script to create test users, clubs, courts, and slots
npx tsx scripts/seed-test-data.ts
```

This creates:
- ✅ 4 test players (John, Maria, Carlos, Sofia)
- ✅ 1 club owner
- ✅ 1 test club in Madrid
- ✅ 4 courts (2 indoor, 2 outdoor)
- ✅ Open hours (8 AM - 10 PM, 7 days/week)
- ✅ Pricing rules
- ✅ Court slots for the next 7 days

**Test User Credentials:**

- **Player 1**: `+1234567890` (John Player, Level 5, Male)
- **Player 2**: `+1234567891` (Maria Garcia, Level 6, Female)
- **Player 3**: `+1234567892` (Carlos Martinez, Level 4, Male)
- **Player 4**: `+1234567893` (Sofia Rodriguez, Level 5, Female)
- **Club Owner**: `+1234567899` (Club Owner)

### Step 5: Start Backend Server

```bash
# Development mode (with auto-reload)
npm run dev

# The server will start on http://localhost:3000
```

**Verify Backend is Running:**

```bash
curl http://localhost:3000/health
# Should return: {"status":"ok","timestamp":"...","uptime":...}
```

---

## 📱 Frontend Setup

### Step 1: Install Dependencies

```bash
cd mobile
npm install
```

### Step 2: Configure API URL

Create a `.env` file in the `mobile/` directory (optional - defaults to `http://localhost:3000`):

```bash
# mobile/.env
EXPO_PUBLIC_API_URL=http://localhost:3000
```

**For iOS Simulator:** Use `http://localhost:3000`  
**For Android Emulator:** Use `http://10.0.2.2:3000`  
**For Physical Device:** Use your computer's IP address (e.g., `http://192.168.1.100:3000`)

### Step 3: Start Frontend

```bash
cd mobile

# Start Expo development server
npx expo start

# Or use npm script
npm start
```

You'll see a QR code. Options:
- Press `i` to open iOS simulator
- Press `a` to open Android emulator
- Scan QR code with Expo Go app on your phone
- Press `w` to open in web browser

---

## 🧪 Testing Scenarios

### Authentication Flow

#### Phone OTP Authentication (Development Bypass)

1. **Start the app** → Navigate to Phone Verification screen
2. **Enter phone number**: `+1234567890`
3. **OTP Code**: Use `123456` (development bypass)
4. **Fill in profile**: First name, last name, gender
5. **Verify** → You should be logged in

**Note**: In development mode, any OTP code works, but `123456` is the bypass code.

#### Testing with Seeded Users

If you want to test with existing users:
1. Use the phone numbers from seeded users
2. Use OTP code: `123456`
3. Complete profile setup

### Discovery Flow

1. **Grant location permission** when prompted
2. **Navigate to Courts tab** → Should show nearby clubs
3. **Tap a club** → Should show club details and courts
4. **Select a court** → Should show available time slots
5. **Select a slot** → Should show booking details

**Test Club Location:**
- The seeded club is in Madrid at coordinates: `40.4168, -3.7038`
- If testing from a different location, the club may not appear
- You can manually set your location or seed a club closer to you

### Private Booking Flow

1. **Find an available slot** (from Courts tab)
2. **Select a slot** (must be in the future)
3. **Create booking** → Creates a booking with status `PENDING_PAYMENT`
4. **Complete payment** (Stripe test card) → Booking status changes to `CONFIRMED`

**Stripe Test Cards:**
- Success: `4242 4242 4242 4242`
- Any future expiry date, any CVC
- See: https://stripe.com/docs/testing

### Public Game Flow

1. **Navigate to Find Players tab**
2. **Create a game**:
   - Select a slot (must be >= 24 hours in the future)
   - Choose gender rule (MIXED or SAME_GENDER)
   - Optionally add a partner
3. **Complete payment** → Game is created with status `OPEN`
4. **Other players join** (need to login with different accounts)
5. **Game fills** → Status changes to `CONFIRMED` when 4 players join

**Testing Tips:**
- Use multiple devices/simulators with different accounts
- Or use different phone numbers from seeded users
- Games require exactly 4 players

### Match Results Flow

1. **Create a public game** and ensure it's confirmed (4 players joined)
2. **Wait for match time to pass** (or use a slot in the past)
3. **Submit match result** (as event creator):
   - Navigate to the completed event
   - Submit score (best of 3 sets)
   - Assign teams (team1 and team2 with 2 players each)
4. **Opponent confirms** (any player from opposing team)
5. **Status changes to CONFIRMED** → Points are updated

**Example Score Submission:**

```json
{
  "team1": ["user_id_1", "user_id_2"],
  "team2": ["user_id_3", "user_id_4"],
  "sets": [
    {"team1_score": 6, "team2_score": 4},
    {"team1_score": 4, "team2_score": 6},
    {"team1_score": 6, "team2_score": 3}
  ]
}
```

### User Profile Flow

1. **Navigate to Profile tab**
2. **View profile** → Should show your details, stats, level, points
3. **Edit profile** → Update name, email, preferences
4. **View leaderboard** → See top players by points
5. **View stats** → Matches played, won, win rate, current streak

---

## 🧰 Testing Tools

### Using curl for Backend Testing

```bash
# Health check
curl http://localhost:3000/health

# Send OTP (replace with your Supabase setup)
curl -X POST http://localhost:3000/auth/phone/start \
  -H "Content-Type: application/json" \
  -d '{"phone_number": "+1234567890"}'

# Verify OTP
curl -X POST http://localhost:3000/auth/phone/verify \
  -H "Content-Type: application/json" \
  -d '{
    "phone_number": "+1234567890",
    "code": "123456",
    "first_name": "Test",
    "last_name": "User",
    "gender": "MALE"
  }'

# Get nearby clubs (replace with your location)
curl "http://localhost:3000/clubs/nearby?lat=40.4168&lng=-3.7038&radius_km=20"
```

### Using Postman/Insomnia

1. Import the following collection structure:
   - Base URL: `http://localhost:3000`
   - Authentication: Bearer Token (from login response)
2. Test endpoints in order:
   - Auth → Discovery → Bookings → Events → Match Results

---

## 🐛 Common Issues & Solutions

### Issue: "Missing Supabase environment variables"

**Solution:**
- Check that `.env` file exists in `server/backend/` directory
- Verify all required variables are set
- Ensure no typos in variable names

### Issue: "Database connection failed"

**Solution:**
- Verify Supabase URL and keys are correct
- Check Supabase project is active
- Ensure PostGIS extension is enabled in Supabase dashboard

### Issue: "Slot not found" when booking

**Solution:**
- Run seed script: `npx tsx server/backend/scripts/seed-test-data.ts`
- Or manually generate slots via background job (runs daily at 2 AM)
- Or create slots manually in Supabase dashboard

### Issue: Frontend can't connect to backend

**Solution:**
- **iOS Simulator**: Use `http://localhost:3000`
- **Android Emulator**: Use `http://10.0.2.2:3000`
- **Physical Device**: 
  - Find your computer's IP: `ipconfig` (Windows) or `ifconfig` (Mac/Linux)
  - Use `http://YOUR_IP:3000` in `.env`
  - Ensure backend and device are on same network
  - Ensure firewall allows connections on port 3000

### Issue: "OTP not sending"

**Solution:**
- In development, use bypass code: `123456`
- Or configure Twilio credentials in `.env`
- Or check auth service code for development mode

### Issue: CORS errors

**Solution:**
- Verify backend CORS configuration allows your frontend origin
- Check `server/backend/src/index.ts` CORS settings
- For local testing, CORS should allow `*` or your Expo dev server URL

### Issue: Background jobs not running

**Solution:**
- Jobs only run when server starts (not in test mode)
- Check server logs for job initialization messages
- Manual slot generation: Use seed script or SQL queries

---

## 📊 Testing Checklist

### Backend Endpoints

- [ ] `GET /health` - Health check
- [ ] `POST /auth/phone/start` - Send OTP
- [ ] `POST /auth/phone/verify` - Verify OTP & login
- [ ] `GET /clubs/nearby` - Find nearby clubs
- [ ] `GET /clubs/:id` - Get club details
- [ ] `GET /clubs/:id/courts` - Get club courts
- [ ] `GET /courts/:id/slots` - Get available slots
- [ ] `POST /bookings/private` - Create private booking
- [ ] `GET /bookings` - Get user bookings
- [ ] `POST /bookings/:id/cancel` - Cancel booking
- [ ] `POST /events` - Create public game
- [ ] `POST /events/:id/join` - Join public game
- [ ] `GET /events` - List available games
- [ ] `POST /events/:id/match-results` - Submit match result
- [ ] `POST /match-results/:id/confirm` - Confirm match result
- [ ] `GET /users/me` - Get user profile
- [ ] `PATCH /users/me` - Update profile
- [ ] `GET /users/me/stats` - Get user stats
- [ ] `GET /users/leaderboard` - Get leaderboard

### Frontend Screens

- [ ] Splash screen → Onboarding
- [ ] Welcome screen → Navigation
- [ ] Phone verification → OTP flow
- [ ] Location setup → GPS permission
- [ ] Home tab → Bookings display
- [ ] Courts tab → Club discovery
- [ ] Find Players tab → Public games
- [ ] Profile tab → User profile & stats
- [ ] Settings → User preferences

### Business Logic

- [ ] Private booking creation
- [ ] Public game creation (gender/skill rules)
- [ ] Public game joining (validation)
- [ ] Match result submission (24h window)
- [ ] Match result confirmation (opponent only)
- [ ] Auto-confirm job (after 24h)
- [ ] Points calculation (on confirmation)
- [ ] Stats calculation (matches, wins, streak)

---

## 🚀 Quick Start Commands

```bash
# Terminal 1: Backend
cd server/backend
npm install
cp .env.example .env
# Edit .env with your credentials
npm run dev

# Terminal 2: Frontend
cd mobile
npm install
npx expo start

# Terminal 3: Seed test data (run once)
cd server/backend
npx tsx scripts/seed-test-data.ts
```

---

## 📝 Notes

- **Development OTP Code**: `123456` (works without Twilio)
- **Stripe Test Mode**: Use test keys and test cards
- **Database**: All operations use Supabase
- **Background Jobs**: Run automatically when backend starts
- **Location**: Default test club is in Madrid - adjust if needed

---

## 🎯 Next Steps After Testing

1. Review any errors or unexpected behavior
2. Check server logs for detailed error messages
3. Verify database state in Supabase dashboard
4. Test edge cases (cancellations, expirations, etc.)
5. Test on real devices for mobile-specific issues

For detailed API documentation, see `server/backend/API_DOCS.md`
