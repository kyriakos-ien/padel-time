# PadelTime - Product Requirements Document

## Product Vision

PadelTime is a mobile platform connecting padel players with courts and each other across Europe. It enables players to discover nearby venues, book courts, and join public games while helping club owners manage their facilities efficiently.

**Tagline**: Find courts. Join games. Play padel.

---

## Target Users

### Primary: Competitive/Serious Players
- Play padel 2-4+ times per week
- Track their skill progression
- Want to find players of similar skill level
- Value reliability (low no-show rate)
- Age range: 25-45
- Location: Major European cities

### Secondary: Club Owners/Managers
- Operate padel venues with 2-10+ courts
- Need efficient booking management
- Want to reduce no-shows and maximize court utilization
- May have staff who manage day-to-day operations

---

## Business Model

### Revenue Streams

1. **Platform Fee (Primary)**
   - 10% of each transaction (configurable)
   - Applied to both private bookings and public game payments
   - Clubs receive weekly payouts minus platform fee

2. **Club Subscription (Planned)**
   - Monthly fee for premium club features
   - Advanced analytics and reporting
   - Priority support

3. **Player Freemium (Planned)**
   - Free: Basic booking and game joining
   - Premium: Advanced stats, priority matching, etc.

---

## MVP Scope

### MVP Success Criteria
**1 real club with 10 completed bookings**

### Core Features (MVP)

#### 1. Court Discovery & Booking
Players can:
- [ ] View nearby courts using location services
- [ ] See court availability by date/time
- [ ] Book a court for private play (90-minute slots)
- [ ] Pay securely via Stripe
- [ ] View booking confirmation and details
- [ ] Cancel booking (refund if >24h before start)

Acceptance Criteria:
- PostGIS-powered search within configurable radius
- Real-time slot availability
- Stripe payment with webhook confirmation
- Push notification on booking confirmation

#### 2. Public Games (4-Player Split)
Players can:
- [ ] Create a public game at an available slot
- [ ] Set gender rule (mixed or same-gender)
- [ ] Invite a partner or leave slot open
- [ ] Join existing public games
- [ ] Pay 1/4 of the court cost
- [ ] See team assignments once game is full
- [ ] Submit match results after playing

Acceptance Criteria:
- Price must be divisible by 4
- Skill level matching: creator's level ±1
- Gender balance: max 2 per gender in mixed games
- Game confirmed when 4 players paid
- Slot reopens if player cancels (replacement allowed)
- Refund only if game doesn't complete

#### 3. Club Owner Management
Club owners can:
- [ ] Create and manage their club profile
- [ ] Add/edit/deactivate courts
- [ ] Set operating hours per weekday
- [ ] Configure pricing rules (time-based, court-specific)
- [ ] View all bookings for their venue
- [ ] Create manual bookings for walk-ins
- [ ] View revenue and payout history
- [ ] Invite staff members with limited permissions

Acceptance Criteria:
- Pricing hierarchy: court+weekday > court > weekday > default
- Slot durations: 60, 90, or 120 minutes (configurable)
- Staff can manage bookings/pricing but not courts/revenue
- Weekly automated payouts via Stripe Connect

---

## Out of Scope (MVP)

### Deferred to Post-MVP

1. **Chat/Messaging**
   - In-app communication between players
   - Group chat for game participants

2. **Tournament System**
   - Organized multi-match competitions
   - Bracket management
   - Tournament registration

3. **Social Features**
   - Friend lists and following
   - Activity feed
   - Player profiles with history

4. **Competitive Rankings**
   - Leaderboard by points/wins
   - Ranking tiers
   - Seasonal resets
   - Note: Backend partially built, frontend disabled, needs design

5. **Advanced Analytics**
   - Detailed performance dashboards
   - Win/loss trends
   - Opponent analysis

---

## User Stories

### Player Stories

**US-P1: Discover Courts**
> As a player, I want to find padel courts near me so that I can book one to play.

Acceptance:
- See courts within 10km by default
- Filter by indoor/outdoor
- See court photos and pricing
- See real-time availability

**US-P2: Book a Court**
> As a player, I want to book a court for a specific time so that I can play with my friends.

Acceptance:
- Select date and available slot
- See total price before payment
- Complete payment securely
- Receive confirmation immediately

**US-P3: Join a Public Game**
> As a player, I want to join a public game so that I can play even when I don't have 3 friends available.

Acceptance:
- Browse games matching my skill level (±1)
- See how many slots are filled
- Join and pay my share (1/4)
- See team assignment when full

**US-P4: Create a Public Game**
> As a player, I want to create a public game so that others can join and fill the court.

Acceptance:
- Select court and time slot
- Choose gender rule and match type
- Optionally invite a partner
- Pay my share upfront
- Game opens for others to join

**US-P5: Cancel Booking**
> As a player, I want to cancel my booking if my plans change.

Acceptance:
- Cancel from booking details
- Full refund if >24h before start
- No refund within 24h (configurable)
- Slot becomes available again

### Club Owner Stories

**US-C1: Onboard My Club**
> As a club owner, I want to add my venue to PadelTime so that players can find and book my courts.

Acceptance:
- Enter club details (name, address, contact)
- Set location on map
- Add court information
- Configure operating hours
- Set pricing rules

**US-C2: Manage Bookings**
> As a club owner, I want to see all bookings so that I know what's happening at my venue.

Acceptance:
- View bookings by date
- See booking details (who, when, status)
- Create manual bookings for walk-ins
- Cancel bookings if needed

**US-C3: Configure Pricing**
> As a club owner, I want to set different prices for different times so that I can maximize revenue.

Acceptance:
- Create pricing rules with time ranges
- Set different prices by weekday
- Set different prices by court
- See which rule applies to a slot

**US-C4: Manage Staff**
> As a club owner, I want to invite staff to help manage bookings so that I don't have to do everything myself.

Acceptance:
- Invite staff by email
- Staff can manage bookings and pricing
- Staff cannot access revenue or add courts
- Remove staff when needed

---

## Key Metrics

### Player Metrics
- Daily/Monthly Active Users (DAU/MAU)
- Bookings per user per month
- Game join rate (joins / available games)
- No-show rate
- Cancellation rate

### Club Metrics
- Courts listed
- Booking utilization rate
- Revenue per court
- Average booking value

### Platform Metrics
- Total Gross Merchandise Value (GMV)
- Platform revenue (fees collected)
- User acquisition cost
- User retention (30/60/90 day)

---

## Technical Requirements

### Performance
- App launch to interactive: <3 seconds
- Search results: <1 second
- Payment processing: <5 seconds

### Reliability
- 99.9% uptime target
- Webhook retry mechanism
- Idempotent payment processing

### Security
- HTTPS everywhere
- JWT authentication
- Stripe PCI compliance (via Stripe.js)
- Phone verification for accounts

### Scalability
- Handle 1000+ concurrent users
- Support multiple time zones
- Multi-currency ready (EUR first)

---

## Dependencies & Integrations

| Service | Purpose | Status |
|---------|---------|--------|
| Supabase | Database & Auth | Integrated |
| Stripe | Payments | Integrated |
| Twilio | SMS/OTP | Integrated |
| PostGIS | Geo search | Integrated |
| Apple Sign-In | Social auth | Integrated |
| Google Sign-In | Social auth | Integrated |
| Fly.io | Backend + Admin hosting | Deployed (fra region) |
| Resend | Email invites | Integrated |
| Firebase | Push notifications | Planned |

---

## Risks & Mitigations

| Risk | Impact | Mitigation |
|------|--------|------------|
| Low club adoption | No supply | Start with 1-3 pilot clubs, offer onboarding support |
| Payment failures | Lost bookings | Webhook retry, manual reconciliation |
| No-shows | Poor UX, lost revenue | Trust score system, deposit option |
| Skill mismatch | Bad game experiences | ±1 level matching, post-game feedback |

---

## Document References

- [APP_FLOW.md](APP_FLOW.md) - User navigation paths
- [TECH_STACK.md](TECH_STACK.md) - Technical dependencies
- [FRONTEND_GUIDELINES.md](FRONTEND_GUIDELINES.md) - Design system
- [BACKEND_STRUCTURE.md](BACKEND_STRUCTURE.md) - API & database
- [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) - Build sequence
