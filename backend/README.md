# PadelTime Backend

Backend API for PadelTime - A padel court booking and match management platform.

## 🏗️ Architecture

- **Framework**: Node.js + Express + TypeScript
- **Database**: PostgreSQL + PostGIS (via Supabase)
- **Payments**: Stripe with Stripe Connect
- **Push Notifications**: Firebase Cloud Messaging
- **Background Jobs**: node-cron

## 📋 Features

### Authentication
- Phone OTP verification (Twilio)
- Apple Sign-In
- Google Sign-In
- JWT-based authentication
- Account linking support

### Booking System
- **Private Bookings**: Book entire court (4 players)
- **Public Games**: Create/join games with 4 players
- 90-minute slot duration
- 10-minute payment hold
- Automatic slot generation based on club hours

### Payment Processing
- Stripe PaymentIntents
- Automatic refunds (24h cancellation policy)
- Weekly payouts to club owners
- Platform fee calculation
- Webhook idempotency

### Public Game Logic
- Gender rules: SAME_GENDER or MIXED (2M+2F)
- Skill level exact matching
- Join deadline: 24h before start
- Auto-expire unfilled events with full refunds
- Creator transfer on cancellation

### Discovery
- PostGIS-based geo search (nearby clubs)
- 20km default search radius
- Court availability queries
- Time-based pricing rules

### Background Jobs
- **Slot Generation**: Daily at 2 AM (next 30 days)
- **Hold Expiry**: Every minute
- **Event Deadline Sweep**: Every 10 minutes
- **Weekly Payouts**: Every Monday at 3 AM

## 🚀 Getting Started

### Prerequisites

- Node.js 18+ and npm
- PostgreSQL 14+ with PostGIS extension
- Supabase account
- Stripe account
- Twilio account (for SMS)
- Firebase project (for push notifications)

### Installation

```bash
# Install dependencies
cd backend
npm install

# Copy environment variables
cp .env.example .env

# Edit .env with your credentials
nano .env
```

### Environment Variables

See `.env.example` for all required variables:

- **Supabase**: URL, anon key, service role key
- **Stripe**: Secret key, webhook secret, platform fee
- **Twilio**: Account SID, auth token, phone number
- **Firebase**: Project ID, private key, client email
- **JWT**: Secret key, expiration time

### Database Setup

```bash
# Run migrations on your Supabase database
# Option 1: Use Supabase dashboard SQL editor
# Copy contents of migrations/001_initial_schema.sql and run

# Option 2: Use psql (if you have direct access)
psql $DATABASE_URL -f migrations/001_initial_schema.sql
```

### Create PostGIS Function (Optional but Recommended)

For optimal geo search performance, create this function in your database:

```sql
CREATE OR REPLACE FUNCTION find_nearby_clubs(
  search_lat DOUBLE PRECISION,
  search_lng DOUBLE PRECISION,
  radius_meters INTEGER
)
RETURNS TABLE (
  id UUID,
  name TEXT,
  address TEXT,
  city TEXT,
  distance_meters DOUBLE PRECISION
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    c.id,
    c.name,
    c.address,
    c.city,
    ST_Distance(
      c.location,
      ST_SetSRID(ST_MakePoint(search_lng, search_lat), 4326)::geography
    ) AS distance_meters
  FROM clubs c
  WHERE
    c.is_active = true
    AND ST_DWithin(
      c.location,
      ST_SetSRID(ST_MakePoint(search_lng, search_lat), 4326)::geography,
      radius_meters
    )
  ORDER BY distance_meters ASC;
END;
$$ LANGUAGE plpgsql;
```

### Development

```bash
# Start development server with auto-reload
npm run dev

# Build TypeScript
npm run build

# Start production server
npm start

# Run tests
npm test
```

## 📡 API Endpoints

### Authentication

```
POST   /auth/phone/start          # Send OTP
POST   /auth/phone/verify         # Verify OTP and login/signup
POST   /auth/apple                # Apple Sign-In
POST   /auth/google               # Google Sign-In
```

### Discovery

```
GET    /clubs/nearby              # Find nearby clubs (PostGIS)
GET    /clubs/:id                 # Get club details
GET    /clubs/:id/courts          # Get club courts
GET    /courts/:id/slots          # Get available slots
```

### Bookings (Authenticated)

```
POST   /bookings/private          # Create private booking
POST   /bookings/:id/cancel       # Cancel booking
GET    /bookings                  # Get user's bookings
```

### Events (Authenticated)

```
POST   /events                    # Create public game
POST   /events/:id/join           # Join public game
POST   /events/:id/cancel-participation  # Cancel participation
POST   /events/:id/creator-cancel # Creator cancel + transfer
GET    /events                    # List available events
```

### Webhooks

```
POST   /webhooks/stripe           # Stripe webhook handler
```

## 🔐 Authentication

All authenticated endpoints require a Bearer token:

```
Authorization: Bearer <jwt_token>
```

## 🗄️ Database Schema

See `migrations/001_initial_schema.sql` for complete schema including:

- **users**: User accounts with preferences and stats
- **clubs**: Padel clubs with geographic location
- **courts**: Individual courts within clubs
- **court_slots**: Generated 90-minute time slots
- **bookings**: Private and public event bookings
- **events**: Public games with gender/skill rules
- **event_participants**: Players in public games
- **payments**: Stripe payment records
- **payouts**: Weekly club payouts
- **pricing_rules**: Time-based pricing
- **match_results**: Post-game results
- **audit_logs**: Audit trail

## 🎯 Business Logic

### Cancellation Policy

- **≥ 24h before start**: Full refund
- **< 24h before start**: No refund
- Slot always reopens regardless of refund

### Public Game Rules

1. **Skill Level**: Exact match required
2. **Gender Rules**:
   - SAME_GENDER: All 4 same gender
   - MIXED: Exactly 2 men + 2 women
3. **Join Deadline**: 24h before start
4. **Unfilled Events**: Auto-expire with full refunds

### Concurrency Control

- Row-level locking (`FOR UPDATE`) on slots
- Optimistic locking on status updates
- Unique constraints on (court_id, start_at)

## 🔧 Stripe Integration

### Webhook Events Handled

- `payment_intent.succeeded`: Confirm booking/event
- `payment_intent.payment_failed`: Release slot
- `charge.refunded`: Update payment status

### Webhook Setup

1. Create webhook in Stripe Dashboard
2. Point to: `https://your-domain.com/webhooks/stripe`
3. Select events: `payment_intent.*`, `charge.refunded`
4. Copy webhook secret to `.env`

## 📊 Monitoring & Logging

- Winston logger with console and file transports
- Structured JSON logs in production
- Audit logs for all critical operations
- Error tracking with stack traces

## 🚢 Deployment

### Option 1: Vercel/Railway

```bash
# Build
npm run build

# Deploy (configure env vars in platform)
```

### Option 2: Docker

```bash
# Build image
docker build -t padeltime-backend .

# Run container
docker run -p 3000:3000 --env-file .env padeltime-backend
```

### Option 3: Traditional VPS

```bash
# Install Node.js
# Clone repo
# Install dependencies
npm install --production

# Build
npm run build

# Use PM2 for process management
npm install -g pm2
pm2 start dist/index.js --name padeltime-backend
```

## 🧪 Testing

```bash
# Run all tests
npm test

# Watch mode
npm run test:watch

# Coverage
npm run test:coverage
```

## 📝 TODO for Production

- [ ] Implement proper Apple ID token verification
- [ ] Implement proper Google ID token verification
- [ ] Set up Stripe Connect for club owners
- [ ] Add Redis for OTP storage (replace in-memory Map)
- [ ] Add rate limiting (express-rate-limit)
- [ ] Add request validation middleware
- [ ] Set up monitoring (Sentry, DataDog)
- [ ] Add API documentation (Swagger/OpenAPI)
- [ ] Implement club owner endpoints
- [ ] Implement match results endpoints
- [ ] Add user profile endpoints
- [ ] Set up CI/CD pipeline
- [ ] Add integration tests
- [ ] Performance testing and optimization

## 📄 License

MIT

## 👥 Support

For issues or questions, contact the development team.
