# PadelTime Backend Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         MOBILE APP (React Native)                    │
│                    iOS / Android / Expo                              │
└────────────────────────────┬────────────────────────────────────────┘
                             │
                             │ HTTPS / REST API
                             │
┌────────────────────────────▼────────────────────────────────────────┐
│                      EXPRESS.JS BACKEND                              │
│                                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐             │
│  │     Auth     │  │   Discovery  │  │   Bookings   │             │
│  │              │  │              │  │              │             │
│  │ • Phone OTP  │  │ • Geo Search │  │ • Private    │             │
│  │ • Apple      │  │ • Clubs      │  │ • Public     │             │
│  │ • Google     │  │ • Courts     │  │ • Cancel     │             │
│  └──────────────┘  └──────────────┘  └──────────────┘             │
│                                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐             │
│  │    Events    │  │   Payments   │  │  Background  │             │
│  │              │  │              │  │     Jobs     │             │
│  │ • Create     │  │ • Stripe     │  │              │             │
│  │ • Join       │  │ • Webhooks   │  │ • Slots Gen  │             │
│  │ • Cancel     │  │ • Refunds    │  │ • Hold Exp   │             │
│  │ • Transfer   │  │ • Payouts    │  │ • Event Exp  │             │
│  └──────────────┘  └──────────────┘  └──────────────┘             │
│                                                                      │
└──────────┬──────────────────┬──────────────────┬───────────────────┘
           │                  │                  │
           │                  │                  │
┌──────────▼─────────┐ ┌─────▼──────────┐ ┌────▼──────────┐
│                    │ │                │ │               │
│  POSTGRESQL +      │ │    STRIPE      │ │    TWILIO     │
│     POSTGIS        │ │                │ │               │
│                    │ │  • Payments    │ │  • SMS OTP    │
│  • Users           │ │  • Refunds     │ │               │
│  • Clubs (GEO)     │ │  • Connect     │ └───────────────┘
│  • Courts          │ │  • Webhooks    │
│  • Slots           │ │                │
│  • Bookings        │ └────────────────┘
│  • Events          │
│  • Payments        │ ┌────────────────┐
│  • Audit Logs      │ │                │
│                    │ │   FIREBASE     │
│  Via SUPABASE      │ │                │
│                    │ │  • Push Notif  │
└────────────────────┘ │  • FCM         │
                       │                │
                       └────────────────┘
```

## Data Flow Examples

### 1. Private Booking Flow

```
User → POST /bookings/private
  ↓
Lock Slot (FOR UPDATE)
  ↓
Validate: AVAILABLE?
  ↓
Set Slot: HELD (10 min)
  ↓
Create Booking: PENDING_PAYMENT
  ↓
Create Stripe PaymentIntent
  ↓
Return to User
  ↓
User Completes Payment
  ↓
Stripe Webhook: payment_intent.succeeded
  ↓
Update Booking: CONFIRMED
  ↓
Update Slot: BOOKED
```

### 2. Public Game Flow

```
Creator → POST /events
  ↓
Lock Slot (FOR UPDATE)
  ↓
Validate: AVAILABLE, >= 24h before start
  ↓
Set Slot: RESERVED_PUBLIC
  ↓
Create Booking: PUBLIC_EVENT
  ↓
Create Event: OPEN
  ↓
Add Participants (creator + partner?)
  ↓
Create PaymentIntent (1 or 2 slots)
  ↓
Return to Creator
  ↓
Other Users → POST /events/:id/join
  ↓
Lock Event (FOR UPDATE)
  ↓
Validate: level, gender, deadline, capacity
  ↓
Add Participant
  ↓
Create PaymentIntent (1 slot)
  ↓
Increment counters (slots_filled, male/female_count)
  ↓
If slots_filled == 4 && before deadline:
  ↓
Set Event: CONFIRMED
  ↓
Set Booking: CONFIRMED
  ↓
Set Slot: BOOKED
```

### 3. Geo Search Flow

```
User → GET /clubs/nearby?lat=40.7&lng=-74&radius_km=20
  ↓
Call PostGIS function: find_nearby_clubs()
  ↓
ST_DWithin(location, point, radius_meters)
  ↓
ST_Distance(location, point) for sorting
  ↓
Return clubs ordered by distance
```

### 4. Background Jobs

```
CRON: Daily 2 AM
  ↓
Slot Generation Job
  ↓
For each active club:
  ↓
Get open hours by weekday
  ↓
Generate 90-min slots for next 30 days
  ↓
UPSERT (ON CONFLICT DO NOTHING)

─────────────────────────────

CRON: Every Minute
  ↓
Hold Expiry Job
  ↓
Find slots: status=HELD, hold_expires_at < NOW
  ↓
Set Slot: AVAILABLE
  ↓
Set Booking: EXPIRED

─────────────────────────────

CRON: Every 10 Minutes
  ↓
Event Deadline Job
  ↓
Find events: status=OPEN, join_deadline < NOW, slots_filled < 4
  ↓
Set Event: EXPIRED
  ↓
Set Booking: EXPIRED
  ↓
Release Slot: AVAILABLE
  ↓
Refund all participants

─────────────────────────────

CRON: Monday 3 AM
  ↓
Weekly Payout Job
  ↓
For each club:
  ↓
Sum confirmed bookings from past week
  ↓
Calculate platform fee
  ↓
Create payout record
  ↓
(Future) Stripe Connect transfer
```

## Concurrency Control

### Slot Locking Strategy

```sql
-- Transaction 1 (User A)
BEGIN;
SELECT * FROM court_slots WHERE id = 'slot-123' FOR UPDATE;
-- Row is now locked

-- Transaction 2 (User B) - WAITS HERE
SELECT * FROM court_slots WHERE id = 'slot-123' FOR UPDATE;
-- Blocked until Transaction 1 commits/rolls back

-- Transaction 1 continues
UPDATE court_slots SET status = 'HELD' WHERE id = 'slot-123';
COMMIT;
-- Lock released

-- Transaction 2 now proceeds
-- But sees status = 'HELD', validation fails
ROLLBACK;
```

### Event Join Race Condition Prevention

```sql
-- Lock event row to prevent concurrent joins
BEGIN;
SELECT * FROM events WHERE id = 'event-123' FOR UPDATE;

-- Check capacity atomically
IF slots_filled >= 4 THEN
  ROLLBACK;
  RETURN 'Event full';
END IF;

-- Validate gender rules with current counts
IF gender_rule = 'MIXED' AND user.gender = 'MALE' AND male_count >= 2 THEN
  ROLLBACK;
  RETURN 'Max males reached';
END IF;

-- Safe to proceed
INSERT INTO event_participants (...);
UPDATE events SET slots_filled = slots_filled + 1, male_count = male_count + 1;
COMMIT;
```

## Security Layers

```
┌─────────────────────────────────────────┐
│  1. HTTPS / TLS Encryption              │
└─────────────────────────────────────────┘
           ↓
┌─────────────────────────────────────────┐
│  2. Helmet.js Security Headers          │
│     • XSS Protection                    │
│     • CSRF Protection                   │
│     • Content Security Policy           │
└─────────────────────────────────────────┘
           ↓
┌─────────────────────────────────────────┐
│  3. CORS Configuration                  │
│     • Allowed origins                   │
│     • Credentials handling              │
└─────────────────────────────────────────┘
           ↓
┌─────────────────────────────────────────┐
│  4. JWT Authentication                  │
│     • Token verification                │
│     • Expiration checks                 │
│     • Role-based access                 │
└─────────────────────────────────────────┘
           ↓
┌─────────────────────────────────────────┐
│  5. Input Validation (Zod)              │
│     • Type checking                     │
│     • Format validation                 │
│     • Sanitization                      │
└─────────────────────────────────────────┘
           ↓
┌─────────────────────────────────────────┐
│  6. Database Constraints                │
│     • Foreign keys                      │
│     • Unique constraints                │
│     • Check constraints                 │
└─────────────────────────────────────────┘
           ↓
┌─────────────────────────────────────────┐
│  7. Audit Logging                       │
│     • All critical operations           │
│     • Actor tracking                    │
│     • Metadata capture                  │
└─────────────────────────────────────────┘
```

## Performance Optimizations

### Database Indexes

```sql
-- Geo search (GiST index on geography column)
CREATE INDEX idx_clubs_location ON clubs USING GIST(location);

-- Composite indexes for common queries
CREATE INDEX idx_bookings_user_status_start 
  ON bookings(user_id, status, start_at DESC);

CREATE INDEX idx_events_level_status_deadline 
  ON events(required_level, status, join_deadline_at);

-- Partial indexes for filtered queries
CREATE INDEX idx_court_slots_available 
  ON court_slots(court_id, start_at) 
  WHERE status = 'AVAILABLE';
```

### Query Optimization

```typescript
// ✅ Good: Select only needed columns
const { data } = await supabase
  .from('bookings')
  .select('id, start_at, price_total')
  .eq('user_id', userId);

// ❌ Bad: Select all columns
const { data } = await supabase
  .from('bookings')
  .select('*')
  .eq('user_id', userId);
```

### Connection Pooling

```typescript
// Supabase handles connection pooling automatically
// Max connections configured in Supabase dashboard
```

## Monitoring & Observability

```
┌─────────────────────────────────────────┐
│  Application Logs (Winston)             │
│  • Structured JSON logs                 │
│  • Log levels: error, warn, info, debug │
│  • File rotation in production          │
└─────────────────────────────────────────┘
           ↓
┌─────────────────────────────────────────┐
│  Audit Logs (Database)                  │
│  • All critical operations              │
│  • User actions tracking                │
│  • Searchable & queryable               │
└─────────────────────────────────────────┘
           ↓
┌─────────────────────────────────────────┐
│  Error Tracking (Future: Sentry)        │
│  • Exception capture                    │
│  • Stack traces                         │
│  • User context                         │
└─────────────────────────────────────────┘
           ↓
┌─────────────────────────────────────────┐
│  Metrics (Future: DataDog/Prometheus)   │
│  • Request rates                        │
│  • Response times                       │
│  • Error rates                          │
│  • Database query performance           │
└─────────────────────────────────────────┘
```
