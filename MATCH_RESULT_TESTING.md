# Match Result Submission Feature - Testing Guide

## ✅ Pre-Testing Checklist

1. **Database Migrations**: Ensure migration `004_add_match_type_to_events.sql` has been run
2. **Backend Running**: Backend server should be running on port 3000
3. **Frontend Ready**: Expo app should be installed and ready to run
4. **Test Data**: Have at least one CONFIRMED event that has ended (for testing)

## 🧪 Test Scenarios

### Test 1: Backend Route Registration ✅

**Goal**: Verify match-results routes are accessible

```bash
# Start backend (if not running)
cd backend
npm run dev

# Test health endpoint
curl http://localhost:3000/health

# Test match-results route structure (will need auth token)
# These routes should exist:
# - POST /events/:id/match-results
# - GET /events/:id/match-result  
# - POST /match-results/:id/confirm
# - GET /match-results/:id
```

**Expected**: Backend starts without errors, routes are registered

---

### Test 2: Get Event Requiring Score ✅

**Goal**: Verify API returns most recent ended event needing submission

**Steps**:
1. Create a CONFIRMED event with 4 participants
2. Ensure event slot has ended (slot.end_at < now)
3. Ensure no match_result exists for this event
4. Call `GET /events/requiring-score` (with auth token)

**Expected Response**:
```json
{
  "success": true,
  "event": {
    "id": "...",
    "participants": [...],
    "submission_deadline": "2024-...",
    "deadline_passed": false,
    ...
  }
}
```

**Or if no event found**:
```json
{
  "error": {
    "message": "No event requiring score submission",
    "statusCode": 404
  }
}
```

---

### Test 3: Get My Events ✅

**Goal**: Verify API returns user's events with match result status

**Steps**:
1. As authenticated user, call `GET /events/my`
2. Verify response includes:
   - All events where user is creator or participant
   - `is_creator` flag
   - `requires_score_submission` flag (for ended matches where user is creator)
   - `match_result` if exists
   - `deadline_passed` flag

**Expected**: Returns array of events with all necessary metadata

---

### Test 4: Submit Match Result ✅

**Goal**: Test complete submission flow

**Prerequisites**:
- User is creator of a CONFIRMED event
- Match has ended
- Within 24h window
- No existing match_result

**Steps**:
1. Call `POST /events/:id/match-results` with:
```json
{
  "team1": ["user-id-1", "user-id-2"],
  "team2": ["user-id-3", "user-id-4"],
  "sets": [
    { "team1_score": 6, "team2_score": 4 },
    { "team1_score": 6, "team2_score": 3 }
  ]
}
```

2. Verify response returns match_result with status "SUBMITTED"

**Expected**: 
- Submission succeeds
- Match result created with status SUBMITTED
- Event still has match_type COMPETITIVE (if it was COMPETITIVE)

---

### Test 5: Points Calculation (COMPETITIVE only) ✅

**Goal**: Verify points only awarded for COMPETITIVE matches

**Steps**:
1. Submit result for COMPETITIVE event
2. Confirm the result (or wait for auto-confirm)
3. Check user points increased
4. Submit result for FRIENDLY event  
5. Confirm the result
6. Check user points did NOT increase

**Expected**: Only COMPETITIVE matches award points

---

### Test 6: Background Job - Mark as FRIENDLY ✅

**Goal**: Verify expired games marked as FRIENDLY after 24h

**Steps**:
1. Create CONFIRMED COMPETITIVE event that ended >24h ago
2. Ensure no match_result exists
3. Wait for hourly job to run (or trigger manually)
4. Check event match_type changed to FRIENDLY

**Expected**: Event match_type = 'FRIENDLY' after job runs

---

### Test 7: Frontend - Blocking Modal ✅

**Goal**: Verify modal appears on app launch/foreground

**Steps**:
1. Have an event requiring score submission
2. Close app completely
3. Reopen app
4. **Expected**: Blocking modal appears immediately

5. Put app in background
6. Bring app to foreground  
7. **Expected**: Modal appears again if event still needs submission

---

### Test 8: Frontend - SubmitResultScreen ✅

**Goal**: Test complete submission UI flow

**Steps**:
1. Navigate to SubmitResultScreen (via modal or profile button)
2. Verify:
   - Event details display correctly
   - 4 participants shown
   - Team selection works (tap to assign players)
   - Score input works (2-3 sets)
   - Validation prevents invalid submissions
   - Submit button disabled until valid
   - Deadline countdown shows

3. Fill valid data:
   - Assign 2 players to Team 1, 2 to Team 2
   - Enter scores: 6-4, 6-3
4. Submit

**Expected**: 
- Submission succeeds
- Modal/screen closes
- Success message shown

---

### Test 9: Frontend - Profile Screen ✅

**Goal**: Verify profile shows real matches with submit button

**Steps**:
1. Navigate to Profile screen
2. Verify "Recent Matches" section:
   - Shows real events from `getMyEvents()`
   - Shows only ended matches
   - Shows "Submit Score" button for matches needing submission
   - Shows actual scores for matches with results
   - Shows "Deadline Passed" badge if applicable

3. Tap "Submit Score" button
4. **Expected**: Navigates to SubmitResultScreen

---

### Test 10: Frontend - ConfirmResultScreen ✅

**Goal**: Test opponent confirmation flow

**Steps**:
1. As creator, submit a match result
2. Login as opponent (different user from opposing team)
3. Navigate to ConfirmResultScreen with matchResultId
4. Verify:
   - Shows submitted score
   - Shows teams and players
   - Shows "Confirm Result" button (only for opposing team)
   - Cannot confirm if same team as submitter

5. Confirm the result
6. **Expected**: Status changes to CONFIRMED, points awarded (if COMPETITIVE)

---

### Test 11: Deadline Handling ✅

**Test 11a: Within 24h Window**
- Match ended, within 24h: Should allow submission, show countdown

**Test 11b: Past 24h Window**  
- Match ended >24h ago, no submission: 
  - Backend: Should mark as FRIENDLY (via job)
  - Frontend: Should show "Deadline Passed" message
  - Should not allow submission

**Test 11c: Submission After Deadline**
- Try to submit after 24h: Should get error "Submission window has expired"

---

### Test 12: Edge Cases ✅

1. **Multiple ended matches**: Only most recent shown in modal
2. **Event already has result**: Modal doesn't show, button doesn't appear
3. **Event marked FRIENDLY**: No submission allowed
4. **Network error**: Graceful error handling, retry option
5. **Invalid team assignment**: Validation prevents submission
6. **Invalid scores**: Validation prevents submission (ties, wrong winner, etc.)

---

## 🔍 Manual Testing Commands

### Backend API Tests (with curl)

```bash
# Set your auth token
export TOKEN="your-auth-token-here"

# Test: Get event requiring score
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/events/requiring-score

# Test: Get my events
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/events/my

# Test: Get specific event
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/events/{event-id}

# Test: Submit match result
curl -X POST \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "team1": ["user-id-1", "user-id-2"],
    "team2": ["user-id-3", "user-id-4"],
    "sets": [
      {"team1_score": 6, "team2_score": 4},
      {"team1_score": 6, "team2_score": 3}
    ]
  }' \
  http://localhost:3000/events/{event-id}/match-results

# Test: Confirm match result
curl -X POST \
  -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/match-results/{match-result-id}/confirm

# Test: Get match result
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:3000/match-results/{match-result-id}
```

---

## 🐛 Known Issues / Notes

1. **TypeScript Build Errors**: Pre-existing Twilio dependency issues don't affect runtime with tsx
2. **Migration Required**: Ensure `004_add_match_type_to_events.sql` is run
3. **Background Jobs**: Run hourly - may need to wait or trigger manually for testing
4. **Time-based Tests**: May need to adjust test data timestamps to simulate different scenarios

---

## ✅ Success Criteria

All tests pass when:
- ✅ Modal appears correctly on app launch/foreground
- ✅ Submission flow works end-to-end
- ✅ Validation prevents invalid submissions
- ✅ Profile screen shows real data with submit button
- ✅ Confirmation flow works for opponents
- ✅ Points only awarded for COMPETITIVE matches
- ✅ Background job marks expired games as FRIENDLY
- ✅ Deadline handling works correctly
- ✅ Edge cases handled gracefully

---

## 🚀 Quick Test Setup

1. **Start Backend**:
   ```bash
   cd backend
   npm run dev
   ```

2. **Start Frontend** (in another terminal):
   ```bash
   npm start
   # Or: npm run ios / npm run android
   ```

3. **Create Test Event**:
   - Use existing seed data or create via API
   - Ensure event has 4 participants
   - Ensure event is CONFIRMED
   - Adjust slot.end_at to be in the past for testing

4. **Test Flow**:
   - Login as event creator
   - App should show blocking modal
   - Complete submission
   - Login as opponent to confirm
   - Verify points updated (if COMPETITIVE)

---

Ready to test! 🎾
