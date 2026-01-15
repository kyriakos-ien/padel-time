# Quick Test Steps - Match Result Submission

## Prerequisites
✅ Migration `004_add_match_type_to_events.sql` run
✅ Backend .env configured (database, etc.)
✅ At least one CONFIRMED event that has ended (for testing)

## Step 1: Start Backend

```bash
cd backend
npm run dev
```

**Check for:**
- Server starts on port 3000
- Log shows: "Background jobs initialized successfully"
- No errors about missing imports

## Step 2: Verify Routes (Quick Test)

Once backend is running, test these endpoints manually or with Postman:

1. **Health Check** (no auth needed):
   ```
   GET http://localhost:3000/health
   ```

2. **Get Event Requiring Score** (needs auth token):
   ```
   GET http://localhost:3000/events/requiring-score
   Headers: Authorization: Bearer YOUR_TOKEN
   ```

3. **Get My Events** (needs auth token):
   ```
   GET http://localhost:3000/events/my
   Headers: Authorization: Bearer YOUR_TOKEN
   ```

## Step 3: Start Frontend

```bash
# From project root
npm start
```

Then choose: `i` for iOS, `a` for Android, or `w` for web

## Step 4: Test Frontend Flow

### Test 4.1: Blocking Modal
1. Login as user with ended event requiring submission
2. ✅ Modal should appear immediately
3. ✅ Cannot dismiss (unless deadline passed)
4. ✅ Shows match details and countdown

### Test 4.2: Submit Result Screen
1. Tap "Submit Score Now" or navigate from profile
2. ✅ Screen loads with event details
3. ✅ Can assign players to teams
4. ✅ Can enter scores
5. ✅ Validation prevents invalid submissions
6. ✅ Submit works

### Test 4.3: Profile Screen
1. Navigate to Profile tab
2. ✅ Shows real matches
3. ✅ "Submit Score" button visible for matches needing submission
4. ✅ Button navigates to SubmitResultScreen

## Common Issues

**Backend won't start:**
- Check .env file exists and has correct database URL
- Check database connection
- Check if port 3000 is available

**Routes return 404:**
- Verify routes are registered in index.ts
- Check route order in events.controller.ts

**Modal doesn't appear:**
- Check if user has ended events
- Check API response in network tab
- Verify useAuth returns correct user

**TypeScript errors:**
- Pre-existing Twilio issues - ignore for now, use `npm run dev` (tsx)

---

Ready to test! Start with backend, then frontend. 🎾
