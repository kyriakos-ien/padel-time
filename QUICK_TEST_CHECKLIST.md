# Quick Test Checklist - Match Result Submission

## ✅ Code Verification (Done)
- [x] All backend routes registered
- [x] All frontend screens created
- [x] API service layer complete
- [x] Navigation routes added
- [x] Background jobs registered
- [x] No linter errors in new code

## 🧪 Testing Steps

### Step 1: Start Backend Server

```bash
cd backend
npm run dev
```

**Expected**: Server starts on port 3000, logs show:
- "🚀 PadelTime backend running on port 3000"
- "Background jobs initialized successfully"

**Check**: 
- Open http://localhost:3000/health
- Should return: `{"status":"ok",...}`

---

### Step 2: Verify Routes Registered

Check server logs when starting - you should see routes registered.

Or test with curl (after getting auth token):
```bash
# Health check (no auth needed)
curl http://localhost:3000/health

# These routes should exist (need auth):
# GET /events/requiring-score
# GET /events/my  
# GET /events/:id
# POST /events/:id/match-results
# GET /events/:id/match-result
# POST /match-results/:id/confirm
# GET /match-results/:id
```

---

### Step 3: Test Backend Endpoints

**Prerequisites**: 
- Database has at least one CONFIRMED event that has ended
- User is the creator of that event
- No match_result exists for that event

**Test 3a: Get Event Requiring Score**
```bash
curl -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:3000/events/requiring-score
```

**Test 3b: Get My Events**
```bash
curl -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:3000/events/my
```

---

### Step 4: Start Frontend

```bash
# From project root
npm start
# Or: npm run ios / npm run android
```

**Expected**: Expo starts, app launches

---

### Step 5: Test Frontend - Blocking Modal

1. **Login** as a user who has an ended event requiring submission
2. **Expected**: Blocking modal appears immediately on app launch
3. **Verify**: 
   - Modal shows match details
   - Shows countdown timer
   - Cannot dismiss (unless deadline passed)
   - "Submit Score Now" button works

---

### Step 6: Test Frontend - SubmitResultScreen

1. Navigate to SubmitResultScreen (via modal or profile)
2. **Verify**:
   - ✅ Event details display
   - ✅ 4 participants shown
   - ✅ Can assign players to teams (tap to toggle)
   - ✅ Can enter scores (2-3 sets)
   - ✅ Validation works (prevents invalid submissions)
   - ✅ Submit button disabled until valid
   - ✅ Countdown shows if within 24h

3. **Fill valid data** and submit
4. **Expected**: Success, screen closes, modal disappears

---

### Step 7: Test Frontend - Profile Screen

1. Navigate to Profile tab
2. **Verify**:
   - ✅ Shows real matches from API
   - ✅ Only shows ended matches
   - ✅ "Submit Score" button appears for matches needing submission
   - ✅ Shows actual scores for matches with results
   - ✅ Shows "Deadline Passed" for expired matches

3. **Tap "Submit Score" button**
4. **Expected**: Navigates to SubmitResultScreen

---

### Step 8: Test Frontend - ConfirmResultScreen

1. As creator, submit a match result
2. **Login as opponent** (different user from opposing team)
3. Navigate to ConfirmResultScreen (via match detail or notification)
4. **Verify**:
   - ✅ Shows submitted score
   - ✅ Shows teams and players
   - ✅ "Confirm" button visible (opponent only)
   - ✅ Cannot confirm if same team

5. **Confirm the result**
6. **Expected**: Status → CONFIRMED, points awarded (if COMPETITIVE)

---

### Step 9: Test Background Job

**Option A: Wait for hourly job**
- Create event that ended >24h ago, no result
- Wait 1 hour, check event match_type = 'FRIENDLY'

**Option B: Trigger manually** (temporary test endpoint or direct DB query)
- Check logs for job execution
- Verify event marked as FRIENDLY

---

### Step 10: Test Edge Cases

1. **Multiple ended matches**: Only most recent shown in modal
2. **Deadline passed**: Shows "Deadline Passed" message
3. **Already submitted**: Modal doesn't show, button doesn't appear
4. **Network error**: Graceful error handling
5. **Invalid submission**: Validation prevents

---

## 🐛 Common Issues & Fixes

**Issue**: Routes return 404
- **Fix**: Check route order in events.controller.ts - specific routes must come before /:id

**Issue**: Modal doesn't appear
- **Fix**: Check if user has ended events, check API response, verify navigation is set up

**Issue**: TypeScript build errors
- **Fix**: Pre-existing Twilio issues don't affect runtime - use `npm run dev` (tsx) instead of build

**Issue**: Background jobs not running
- **Fix**: Check server logs, verify jobs initialized, check cron syntax

---

## ✅ Success Criteria

All working when:
- ✅ Backend starts without errors
- ✅ All routes accessible
- ✅ Modal appears on app launch
- ✅ Submission flow works
- ✅ Profile shows real data
- ✅ Confirmation works
- ✅ Points calculated correctly
- ✅ Background jobs run

Ready to test! 🎾
