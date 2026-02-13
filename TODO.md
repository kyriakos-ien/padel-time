# PadelTime - MVP Launch Checklist

> **Last Updated:** 2026-02-13
> **Target:** Launch admin dashboard for club owner onboarding
> **Status:** 🟢 READY FOR LAUNCH (with pre-launch checklist below)

---

## Executive Summary

The PadelTime admin dashboard is **feature-complete and production-ready**. All core functionality has been implemented, tested, and verified. The remaining work is primarily **deployment, configuration, and end-to-end testing**.

| Category | Status | Notes |
|----------|--------|-------|
| Admin Dashboard | ✅ Complete | All 12 pages functional |
| Backend API | ✅ Complete | All endpoints implemented |
| Database | ✅ Complete | 15 migrations ready |
| Authentication | ✅ Complete | JWT + email invites |
| Unit Tests | ✅ Passing | 104 tests |
| Build | ✅ Success | 0 TypeScript errors |

**Estimated time to launch:** 1-2 days (deployment + testing)

---

## Pre-Launch Checklist

### 1. Infrastructure Setup
- [ ] **Deploy Backend**
  - [ ] Choose hosting (Railway, Render, AWS, etc.)
  - [ ] Set up Node.js 20+ environment
  - [ ] Configure environment variables (see below)
  - [ ] Enable HTTPS with SSL certificate

- [ ] **Deploy Admin Dashboard**
  - [ ] Build: `npm run build` in `/admin`
  - [ ] Deploy to Vercel/Netlify/Cloudflare Pages
  - [ ] Set `VITE_API_URL` to production backend URL
  - [ ] Set `VITE_SENTRY_DSN` for error tracking (optional but recommended)

- [ ] **Database (Supabase)**
  - [ ] Create production Supabase project
  - [ ] Run all migrations (15 files in `/backend/migrations`)
  - [ ] Enable PostGIS extension for geo queries
  - [ ] Set up Row Level Security policies (if not using service key)

### 2. Environment Variables

**Backend (`/backend/.env`):**
```bash
# Database
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=your-service-key

# Auth
JWT_SECRET=generate-a-secure-random-string
JWT_EXPIRES_IN=7d

# Stripe
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PLATFORM_FEE_BPS=1000  # 10%

# Email (Resend)
RESEND_API_KEY=re_...
FROM_EMAIL=PadelTime <noreply@yourdomain.com>
EMAIL_LOGO_URL=https://yourdomain.com/logo.png

# App
FRONTEND_URL=https://admin.yourdomain.com
NODE_ENV=production
PORT=3000
```

**Admin Dashboard (`/admin/.env`):**
```bash
VITE_API_URL=https://api.yourdomain.com
VITE_SENTRY_DSN=https://...@sentry.io/...  # Optional
```

### 3. Third-Party Services

- [ ] **Stripe**
  - [ ] Create Stripe account (if not done)
  - [ ] Get production API keys
  - [ ] Set up webhook endpoint: `POST /payments/webhook`
  - [ ] Configure webhook events: `payment_intent.succeeded`, `payment_intent.payment_failed`
  - [ ] Test with Stripe CLI: `stripe listen --forward-to localhost:3000/payments/webhook`

- [ ] **Resend (Email)**
  - [ ] Create Resend account
  - [ ] Verify sending domain (DNS records)
  - [ ] Get API key
  - [ ] Test invite emails

- [ ] **Sentry (Error Tracking)** - Optional but recommended
  - [ ] Create Sentry project
  - [ ] Get DSN for frontend
  - [ ] Verify errors are captured

### 4. End-to-End Testing

**Critical Flows to Test:**
- [ ] **Club Owner Onboarding**
  - [ ] Admin invites new club via `/admin/invite-club`
  - [ ] Club owner receives email with invite link
  - [ ] Club owner completes registration
  - [ ] Club owner goes through 5-step onboarding wizard
  - [ ] Club details, hours, courts, pricing all saved correctly

- [ ] **Manual Booking (Walk-in)**
  - [ ] Create booking from calendar page
  - [ ] Verify correct price calculated based on duration (60/90/120 min)
  - [ ] Booking appears on calendar
  - [ ] Cancel booking works

- [ ] **Staff Management**
  - [ ] Invite staff member via email
  - [ ] Staff receives email and accepts invite
  - [ ] Staff can log in and see appropriate pages (no Revenue/Staff)
  - [ ] Staff can manage bookings

- [ ] **Pricing**
  - [ ] Set fixed pricing and verify bookings use it
  - [ ] Set dynamic pricing (different rates by time/day)
  - [ ] Verify most-specific-rule-wins logic

### 5. Data Setup

- [ ] **Create Admin User**
  ```sql
  UPDATE users SET role = 'ADMIN' WHERE email = 'your-email@example.com';
  ```

- [ ] **Verify Migrations**
  - All 15 migrations should be applied
  - Check that PostGIS extension is enabled
  - Verify RPC functions exist: `lock_slot_for_booking`, `check_club_access`

---

## Known Limitations (Acceptable for MVP)

These are documented, understood, and not blocking launch:

1. **Admin Pages Dummy Data** - Properly gated behind `DEV && !VITE_API_URL`. In production with API URL set, real data is used.

2. **Bundle Size Warning** - 279KB gzipped is acceptable for SPA. Can optimize later with code splitting.

3. **Backend TODOs** (4 total, none blocking MVP):
   - `users.service.ts:318` - City filter (not used yet)
   - `weekly-payout.job.ts:106` - Stripe Connect transfer (payouts are tracked, transfer is manual for now)
   - `auth.service.ts:397` - Apple ID verification (mobile app only)
   - `points.service.ts:18` - Level formula (deferred feature)

---

## Post-MVP Roadmap

These features are explicitly deferred (per PRD):

| Feature | Priority | Notes |
|---------|----------|-------|
| Stripe Connect Payouts | High | Automate weekly transfers to clubs |
| SMS Booking Reminders | High | Twilio integration ready (`src/sms/`), reply YES to confirm |
| Dark Mode | Medium | User preference |
| Multi-language (i18n) | Medium | Start with English, add Greek/Spanish |
| Mobile App Polish | Medium | Complete booking flow with Stripe sheet |
| Advanced Analytics | Low | Court utilization reports, revenue forecasts |
| Rankings/Leaderboard | Low | Needs design work |
| Chat/Messaging | Low | Player-to-player communication |
| Tournaments | Low | Tournament bracket system |
| Push Notifications | Low | Booking reminders, game invites |

---

## Quick Reference

### Start Development
```bash
# Backend
cd backend && npm run dev

# Admin Dashboard
cd admin && npm run dev
```

### Run Tests
```bash
# Admin Dashboard tests
cd admin && npm test

# Backend tests
cd backend && npm test
```

### Build for Production
```bash
# Admin Dashboard
cd admin && npm run build
# Output: /admin/dist/

# Backend (TypeScript compile)
cd backend && npm run build
# Output: /backend/dist/
```

### Database Migrations
```bash
# Run migrations manually via Supabase dashboard SQL editor
# Or use: psql $DATABASE_URL -f migrations/001_initial_schema.sql
```

---

## Contacts & Resources

- **Supabase Dashboard:** https://app.supabase.com
- **Stripe Dashboard:** https://dashboard.stripe.com
- **Resend Dashboard:** https://resend.com
- **Sentry Dashboard:** https://sentry.io

---

## Changelog

**2026-02-13:**
- Dashboard UI/UX improvements (period selector, unified cards)
- Fixed pricing calculation for variable duration bookings
- Fixed utilization calculation (period-aware, duration-aware)
- Fixed chart focus outline (blue box)
- Created this TODO.md file

**2026-02-08:**
- Staff access and email invites
- Role-based sidebar filtering

**2026-02-05:**
- Full code review (4 rounds)
- React Query migration
- Club Players feature
- 104 unit tests

---

**Ready to launch!** 🚀
