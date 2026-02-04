# PadelTime - Backend Structure

This document defines the database schema, API endpoints, and service architecture.

---

## Database Schema

### Extensions
```sql
uuid-ossp       -- UUID generation
postgis         -- Geographic/spatial queries
citext          -- Case-insensitive text
```

### Enums

| Enum | Values |
|------|--------|
| `user_role` | USER, CLUB_OWNER, ADMIN |
| `gender` | MALE, FEMALE |
| `auth_provider` | PHONE, APPLE, GOOGLE, EMAIL |
| `court_type` | INDOOR, OUTDOOR |
| `slot_status` | AVAILABLE, HELD, RESERVED_PUBLIC, BOOKED, BLOCKED |
| `booking_type` | PRIVATE, PUBLIC_EVENT, MANUAL |
| `booking_status` | PENDING_PAYMENT, CONFIRMED, CANCELLED, EXPIRED, REFUNDED |
| `event_status` | OPEN, FULL, CONFIRMED, EXPIRED, CANCELLED |
| `gender_rule` | MIXED, SAME_GENDER |
| `match_type` | COMPETITIVE, FRIENDLY |
| `participant_status` | ACTIVE, CANCELLED, NO_SHOW |
| `participant_team` | TEAM1, TEAM2 |
| `payment_status` | REQUIRES_ACTION, PROCESSING, SUCCEEDED, FAILED, REFUNDED |
| `payout_status` | PENDING, PAID, FAILED |
| `match_result_status` | DRAFT, SUBMITTED, CONFIRMED, DISPUTED |

---

### Tables

#### users
```sql
id UUID PRIMARY KEY
first_name TEXT NOT NULL
last_name TEXT NOT NULL
email CITEXT UNIQUE
phone_number TEXT UNIQUE
phone_verified_at TIMESTAMPTZ
password_hash TEXT
gender gender NOT NULL
role user_role DEFAULT 'USER'
strong_hand TEXT
preferred_court_side TEXT
preferred_time_of_day TEXT
level INTEGER DEFAULT 1 CHECK (1-10)
points INTEGER DEFAULT 0
trust_score NUMERIC(4,2) DEFAULT 5.00 CHECK (0-10)
date_of_birth DATE
avatar_url TEXT
deleted_at TIMESTAMPTZ
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
```

#### user_auth_identities
```sql
id UUID PRIMARY KEY
user_id UUID REFERENCES users
provider auth_provider NOT NULL
provider_subject TEXT NOT NULL
created_at TIMESTAMPTZ
UNIQUE(provider, provider_subject)
```

#### clubs
```sql
id UUID PRIMARY KEY
owner_user_id UUID REFERENCES users
name TEXT NOT NULL
description TEXT
address TEXT NOT NULL
city TEXT NOT NULL
country TEXT NOT NULL
postal_code TEXT
timezone TEXT NOT NULL
location GEOGRAPHY(POINT, 4326) NOT NULL
phone TEXT
email TEXT
website TEXT
facebook_url TEXT
instagram_url TEXT
is_active BOOLEAN DEFAULT TRUE
setup_completed BOOLEAN DEFAULT FALSE
invite_token UUID
invite_token_expires_at TIMESTAMPTZ
invited_email VARCHAR(255)
invited_at TIMESTAMPTZ
invite_accepted_at TIMESTAMPTZ
slot_durations INTEGER[] DEFAULT '{90}' CHECK ([60,90,120])
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
```

#### courts
```sql
id UUID PRIMARY KEY
club_id UUID REFERENCES clubs CASCADE
name TEXT NOT NULL
type court_type NOT NULL
is_active BOOLEAN DEFAULT TRUE
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
```

#### club_open_hours
```sql
id UUID PRIMARY KEY
club_id UUID REFERENCES clubs CASCADE
weekday INTEGER CHECK (0-6)
open_time TIME NOT NULL
close_time TIME NOT NULL CHECK (close > open)
created_at TIMESTAMPTZ
```

#### court_slots
```sql
id UUID PRIMARY KEY
court_id UUID REFERENCES courts CASCADE
start_at TIMESTAMPTZ NOT NULL
end_at TIMESTAMPTZ NOT NULL
status slot_status DEFAULT 'AVAILABLE'
hold_expires_at TIMESTAMPTZ
booking_id UUID
event_id UUID
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
UNIQUE (court_id, start_at)
CHECK (end_at = start_at + 90 minutes)
```

#### pricing_rules
```sql
id UUID PRIMARY KEY
club_id UUID REFERENCES clubs CASCADE
court_id UUID REFERENCES courts CASCADE (optional)
weekday INTEGER CHECK (0-6) (optional)
start_time TIME NOT NULL
end_time TIME NOT NULL CHECK (end > start)
price_total INTEGER NOT NULL (cents)
currency CHAR(3) DEFAULT 'EUR'
created_at TIMESTAMPTZ
```

**Pricing Hierarchy** (most to least specific):
1. court + weekday
2. court only
3. weekday only
4. club default

#### bookings
```sql
id UUID PRIMARY KEY
type booking_type NOT NULL
user_id UUID REFERENCES users (nullable for manual)
guest_id UUID REFERENCES club_guests (nullable)
club_id UUID REFERENCES clubs
court_id UUID REFERENCES courts
slot_id UUID REFERENCES court_slots
start_at TIMESTAMPTZ NOT NULL
end_at TIMESTAMPTZ NOT NULL
status booking_status DEFAULT 'PENDING_PAYMENT'
price_total INTEGER NOT NULL (cents)
currency CHAR(3) DEFAULT 'EUR'
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
CHECK (user_id OR guest_id is NOT NULL)
```

#### club_guests
```sql
id UUID PRIMARY KEY
club_id UUID REFERENCES clubs CASCADE
name TEXT NOT NULL
phone TEXT NOT NULL
email TEXT
notes TEXT
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
UNIQUE (club_id, phone)
```

#### events
```sql
id UUID PRIMARY KEY
booking_id UUID UNIQUE REFERENCES bookings CASCADE
club_id UUID REFERENCES clubs
court_id UUID REFERENCES courts
slot_id UUID REFERENCES court_slots
creator_user_id UUID REFERENCES users
gender_rule gender_rule NOT NULL
required_level INTEGER CHECK (1-10)
match_type match_type DEFAULT 'COMPETITIVE'
join_deadline_at TIMESTAMPTZ NOT NULL
slots_total INTEGER DEFAULT 4 CHECK (=4)
slots_filled INTEGER DEFAULT 0 CHECK (0-4)
male_count INTEGER DEFAULT 0 CHECK (0-4)
female_count INTEGER DEFAULT 0 CHECK (0-4)
status event_status DEFAULT 'OPEN'
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
CHECK (male_count + female_count = slots_filled)
```

#### event_participants
```sql
id UUID PRIMARY KEY
event_id UUID REFERENCES events CASCADE
user_id UUID REFERENCES users
status participant_status DEFAULT 'ACTIVE'
team participant_team (nullable)
payment_id UUID
joined_at TIMESTAMPTZ
cancelled_at TIMESTAMPTZ
UNIQUE (event_id, user_id)
```

#### payments
```sql
id UUID PRIMARY KEY
user_id UUID REFERENCES users
booking_id UUID REFERENCES bookings
event_id UUID REFERENCES events
amount INTEGER NOT NULL (cents)
currency CHAR(3) DEFAULT 'EUR'
status payment_status DEFAULT 'REQUIRES_ACTION'
stripe_payment_intent_id TEXT UNIQUE NOT NULL
stripe_refund_id TEXT
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
```

#### stripe_webhook_events
```sql
id TEXT PRIMARY KEY (Stripe event ID)
type TEXT NOT NULL
processed_at TIMESTAMPTZ
```

#### payouts
```sql
id UUID PRIMARY KEY
club_id UUID REFERENCES clubs
week_start DATE NOT NULL
week_end DATE NOT NULL
amount_gross INTEGER (cents)
amount_platform_fee INTEGER (cents)
amount_net INTEGER (cents)
status payout_status DEFAULT 'PENDING'
stripe_transfer_id TEXT
created_at TIMESTAMPTZ
UNIQUE (club_id, week_start, week_end)
CHECK (amount_net = amount_gross - amount_platform_fee)
```

#### match_results
```sql
id UUID PRIMARY KEY
event_id UUID REFERENCES events
booking_id UUID REFERENCES bookings
score JSONB NOT NULL
status match_result_status DEFAULT 'DRAFT'
submitted_by_user_id UUID REFERENCES users
confirmed_by_user_ids UUID[] DEFAULT '{}'
created_at TIMESTAMPTZ
updated_at TIMESTAMPTZ
CHECK (event_id OR booking_id is NOT NULL)
```

#### club_staff
```sql
id UUID PRIMARY KEY
club_id UUID REFERENCES clubs CASCADE
user_id UUID REFERENCES users CASCADE
invited_by_user_id UUID REFERENCES users
created_at TIMESTAMPTZ
UNIQUE (club_id, user_id)
```

#### audit_logs
```sql
id UUID PRIMARY KEY
actor_user_id UUID REFERENCES users
action TEXT NOT NULL
entity_type TEXT NOT NULL
entity_id UUID NOT NULL
metadata JSONB DEFAULT '{}'
created_at TIMESTAMPTZ
```

---

### Database Functions (RPC)

#### lock_slot_for_booking(slot_id UUID)
Atomically lock a slot with `FOR UPDATE` to prevent race conditions.

#### find_nearby_clubs(lat, lng, radius_meters)
PostGIS spatial search returning clubs within radius, ordered by distance.

#### get_user_upcoming_bookings_count(user_uuid)
Count user's confirmed/pending bookings in the future.

#### can_user_join_event(user_uuid, event_uuid)
Validate: not already in event, event open, not full, level match, gender balance.

#### check_club_access(user_id, club_id)
Returns `{ has_access, is_owner, is_staff, is_admin }`.

---

## API Endpoints

### Authentication (`/auth`)

| Method | Endpoint | Auth | Body | Response |
|--------|----------|------|------|----------|
| POST | `/phone/start` | No | `{ phone_number }` | Success message |
| POST | `/phone/verify` | No | `{ phone_number, code, first_name, last_name, gender }` | `{ user, token, is_new_user }` |
| POST | `/phone/link` | Yes | `{ phone_number, code }` | Success |
| POST | `/apple` | No | `{ id_token, first_name?, last_name?, gender? }` | `{ user, token, is_new_user, requires_phone }` |
| POST | `/google` | No | `{ id_token, gender? }` | `{ user, token, is_new_user, requires_phone }` |
| POST | `/google/complete` | No | `{ id_token, phone_number, code, gender }` | `{ user, token }` |
| POST | `/email/signup` | No | `{ email, password, first_name, last_name, gender }` | `{ user, token }` |
| POST | `/email/login` | No | `{ email, password }` | `{ user, token }` |
| GET | `/invite/:token` | No | - | `{ valid, club_name, email }` |
| POST | `/invite/accept` | No | `{ token, password, first_name, last_name, gender, phone_number? }` | `{ user, token }` |

### Users (`/users`)

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/me` | Yes | Get current user profile |
| PATCH | `/me` | Yes | Update profile |
| GET | `/me/stats` | Yes | Get match statistics |
| GET | `/me/friends` | Yes | Get friends list (placeholder) |
| GET | `/leaderboard` | Yes | Get global leaderboard |
| GET | `/:id` | Yes | Get user's public profile |
| DELETE | `/me` | Yes | Soft delete account |
| POST | `/me/friends/:userId` | Yes | Add friend (placeholder) |
| DELETE | `/me/friends/:userId` | Yes | Remove friend (placeholder) |

### Bookings (`/bookings`)

| Method | Endpoint | Auth | Body | Response |
|--------|----------|------|------|----------|
| POST | `/private` | Yes | `{ slot_id }` | `{ booking, payment_intent }` |
| GET | `/` | Yes | - | User's bookings |
| POST | `/:id/cancel` | Yes | - | `{ refund_eligible, refund_amount }` |

### Events (`/events`)

| Method | Endpoint | Auth | Body | Response |
|--------|----------|------|------|----------|
| POST | `/` | Yes | `{ slot_id, gender_rule, match_type, partner_user_id? }` | `{ event, payment_intent }` |
| POST | `/:id/join` | Yes | `{ team? }` | `{ participant, payment_intent }` |
| POST | `/:id/confirm-payment` | Yes | `{ payment_intent_id }` | Success |
| PATCH | `/:id/switch-team` | Yes | - | Updated participant |
| POST | `/:id/cancel-participation` | Yes | - | Refund info |
| POST | `/:id/creator-cancel` | Yes | - | Ownership transferred |
| GET | `/` | Yes | Query params | Available events |
| GET | `/my` | Yes | - | User's events |
| GET | `/requiring-score` | Yes | - | Event needing result submission |
| GET | `/:id` | Yes | - | Event details |
| POST | `/:id/match-results` | Yes | `{ score }` | Match result |
| GET | `/:id/match-result` | Yes | - | Event's match result |

**Event Query Parameters:**
- `status` - Filter by event status
- `gender_rule` - MIXED or SAME_GENDER
- `level` - Required skill level
- `from`, `to` - Date range
- `club_id` - Specific club
- `lat`, `lng`, `radius_km` - Location search

### Discovery (Public)

| Method | Endpoint | Auth | Query | Response |
|--------|----------|------|-------|----------|
| GET | `/clubs/nearby` | No | `lat, lng, radius_km?` | Nearby clubs |
| GET | `/clubs/:id` | No | - | Club details |
| GET | `/clubs/:id/courts` | No | - | Club's courts |
| GET | `/courts/:id/slots` | No | `from, to` | Available slots |

### Club Owner (`/club-owner`)

**Requires CLUB_OWNER or ADMIN role**

#### Club Management
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/clubs` | Owner | Create club |
| GET | `/clubs` | Any | Get owned/staff clubs |
| GET | `/clubs/:clubId` | Staff+ | Get club details |
| PATCH | `/clubs/:clubId` | Owner | Update club |
| POST | `/clubs/:clubId/complete-setup` | Owner | Mark setup done |

#### Court Management
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| POST | `/clubs/:clubId/courts` | Owner | Create court |
| GET | `/clubs/:clubId/courts` | Staff+ | Get courts |
| PATCH | `/courts/:courtId` | Owner | Update court |
| DELETE | `/courts/:courtId` | Owner | Deactivate court |

#### Hours & Pricing
| Method | Endpoint | Access | Body |
|--------|----------|--------|------|
| PUT | `/clubs/:clubId/hours` | Staff+ | `{ hours: [{ weekday, open_time, close_time }] }` |
| GET | `/clubs/:clubId/hours` | Staff+ | - |
| POST | `/clubs/:clubId/pricing` | Staff+ | `{ court_id?, weekday?, start_time, end_time, price_total }` |
| GET | `/clubs/:clubId/pricing` | Staff+ | - |
| DELETE | `/pricing/:ruleId` | Staff+ | - |

#### Bookings
| Method | Endpoint | Access | Body |
|--------|----------|--------|------|
| GET | `/clubs/:clubId/bookings` | Staff+ | Query: date range |
| POST | `/clubs/:clubId/bookings` | Staff+ | `{ court_id, start_at, duration_minutes, customer_name, customer_phone, email?, notes? }` |

#### Revenue & Payouts
| Method | Endpoint | Access | Description |
|--------|----------|--------|-------------|
| GET | `/clubs/:clubId/revenue` | Owner | Revenue stats |
| GET | `/clubs/:clubId/payouts` | Owner | Payout history |

#### Staff Management
| Method | Endpoint | Access | Body |
|--------|----------|--------|------|
| GET | `/clubs/:clubId/staff` | Owner | - |
| POST | `/clubs/:clubId/staff` | Owner | `{ email }` |
| DELETE | `/clubs/:clubId/staff/:staffId` | Owner | - |

### Admin (`/admin`)

**Requires ADMIN role**

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/users` | List all users (paginated) |
| GET | `/users/:id` | Get user with stats |
| PATCH | `/users/:id` | Update any user |
| DELETE | `/users/:id` | Soft delete user |
| GET | `/clubs` | List all clubs (paginated) |
| GET | `/clubs/:id` | Get club with stats |
| PATCH | `/clubs/:id` | Update any club |
| POST | `/clubs/invite` | Create club owner invite |
| GET | `/clubs/pending` | Get pending invites |
| POST | `/clubs/:clubId/resend-invite` | Resend invite |
| GET | `/stats` | Platform statistics |
| POST | `/impersonate/:userId` | Get impersonation token |

### Webhooks (`/webhooks`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/stripe` | Stripe webhook handler (raw body) |

**Handled Events:**
- `payment_intent.succeeded` - Confirm booking, update slot
- `payment_intent.payment_failed` - Release slot, expire booking
- `charge.refunded` - Update payment status

---

## Service Architecture

### Auth Service
- OTP generation (dev: "123456", prod: random 6-digit)
- JWT generation (7 day expiry by default)
- Apple/Google token verification
- Password hashing (bcrypt, 10 rounds)
- Invite token validation

### Bookings Service
- Atomic slot locking via RPC
- Price calculation from pricing rules
- 10-minute hold mechanism
- Stripe PaymentIntent creation
- Refund eligibility (>24h before start)

### Events Service
- Event creation with payment
- Join validation (level ±1, gender balance)
- Team assignment
- Ownership transfer on creator cancel
- Status transitions (OPEN → FULL → CONFIRMED)

### Pricing Service
- Rule matching by specificity
- Public game price validation (divisible by 4)
- Platform fee calculation (10% default)
- Per-player price calculation

### Discovery Service
- PostGIS nearby search
- Court slot availability
- Club details with courts

### Club Owner Service
- Club CRUD operations
- Court management
- Hours and pricing rules
- Manual booking creation
- Staff invitation

### Admin Service
- User/club management
- Platform statistics
- Impersonation tokens
- Invite management

---

## Middleware

### authenticate
Verify JWT from `Authorization: Bearer <token>` header.
Attaches `req.user` with user data.

### requireRole(...roles)
Check `req.user.role` against allowed roles.
Returns 403 if not authorized.

### requireClubAccess(permission, clubIdParam?)
- `permission`: 'owner_only' | 'staff_allowed'
- Uses `check_club_access` RPC
- Sets `req.clubAccess` and `req.clubId`

### requireAdmin
Shorthand for `requireRole('ADMIN')`.

---

## Error Handling

### Error Classes
```typescript
AppError (base, 500)
BadRequestError (400)
UnauthorizedError (401)
ForbiddenError (403)
NotFoundError (404)
ConflictError (409)
InternalServerError (500)
```

### Error Response
```json
{
  "error": {
    "message": "Slot is no longer available",
    "statusCode": 409
  }
}
```

### Async Handler
All route handlers wrapped in `asyncHandler()` to catch errors.

---

## Stripe Integration

### Payment Flow
1. Create booking/join event → Generate PaymentIntent
2. Return `client_secret` to frontend
3. Frontend completes payment with Stripe SDK
4. Webhook confirms success → Update booking/slot status

### Webhook Security
- Verify signature with `STRIPE_WEBHOOK_SECRET`
- Store processed event IDs for idempotency
- Retry mechanism for failed processing

### Refund Policy
- **>24h before start**: Full refund
- **<24h before start**: No refund (configurable)

### Platform Fee
- Default: 10% (1000 basis points)
- Configurable via `STRIPE_PLATFORM_FEE_BPS`
- Deducted from club payouts

---

## Background Jobs

| Job | Schedule | Purpose |
|-----|----------|---------|
| Slot Generation | Daily | Generate slots for upcoming days |
| Event Deadline | Every 5 min | Expire events past deadline |
| Hold Expiry | Every minute | Release expired holds |
| Weekly Payout | Weekly | Process club payouts |
| Match Result Auto-confirm | Daily | Auto-confirm unconfirmed results |
| Match Result Deadline | Daily | Handle overdue result submissions |

---

## Logging & Audit

### Logger (Winston)
- JSON format with timestamps
- Levels: debug (dev), info (prod)
- Files: error.log, combined.log

### Audit Log
Every critical action logged to `audit_logs` table:
- USER_PROFILE_UPDATED
- USER_ACCOUNT_DELETED
- BOOKING_CREATED
- BOOKING_CANCELLED
- PAYMENT_SUCCEEDED
- PAYMENT_REFUNDED

---

## Document References

- [database.ts](backend/src/types/database.ts) - TypeScript types
- [001_complete_schema.sql](backend/sql/001_complete_schema.sql) - Full schema
- [migrations/](backend/migrations/) - Schema changes
- [TECH_STACK.md](TECH_STACK.md) - Dependencies
