# Phase 5 Testing Guide: Answer Reveal and Scoring

## Overview
This guide provides step-by-step instructions to test all Phase 5 functionality (User Story 3: Answer Reveal and Scoring).

## Prerequisites
1. Development server running (`npm start`)
2. Host dashboard accessible at http://localhost:4200/host
3. Ability to open Board window (popup blockers disabled)
4. Questions loaded into the system

## Test Scenarios

### Test 1: Basic Answer Reveal
**Goal**: Verify that answers can be revealed and points accumulate

**Steps**:
1. Open Host Dashboard (http://localhost:4200/host)
2. Set team names (Team A: "Smiths", Team B: "Jones")
3. Load a question from the question library
4. Click "Start Face-off" in Buzzer Control Panel
5. Press Team A's buzzer key (default: 'a')
6. Click "Play" to have Team A play
7. In Answer Control Panel, click "Reveal" on the first answer

**Expected Results**:
- ✓ Answer slot on Board window flips/reveals with animation
- ✓ Answer text and points displayed on Board
- ✓ Round Points accumulator in Answer Control Panel updates
- ✓ Reveal button becomes disabled with "Revealed" label
- ✓ Answer slot on Board shows green background

### Test 2: Multiple Answer Reveals
**Goal**: Verify that multiple answers can be revealed in sequence

**Steps**:
1. Continue from Test 1
2. Reveal 2-3 more answers from Answer Control Panel
3. Observe round points accumulation

**Expected Results**:
- ✓ Each answer reveals independently
- ✓ Round points increase by each answer's point value
- ✓ All revealed answers show green background on Board
- ✓ Answers remain sorted by points (highest first) on Board

### Test 3: Strike Tracking
**Goal**: Verify strike tracking up to maximum of 3

**Steps**:
1. Continue from Test 2
2. Click "Add Strike" button in Score Control Panel
3. Observe strike indicator on Board
4. Add 2 more strikes (total 3)
5. Try to add a 4th strike

**Expected Results**:
- ✓ Strike indicator on Board shows each X symbol filling in
- ✓ Strike symbols animate on Board when added
- ✓ Host panel shows strike count (1, 2, 3)
- ✓ "Add Strike" button becomes disabled at 3 strikes
- ✓ Error displayed if attempting to add 4th strike

### Test 4: Award Points to Team
**Goal**: Verify points are awarded and round ends

**Steps**:
1. Continue from Test 3
2. Note current Round Points value (e.g., 125)
3. Click "Award to Smiths" button in Score Control Panel
4. Observe team scores on Board

**Expected Results**:
- ✓ Team A's score increases by round points amount
- ✓ Score on Board animates (count-up effect) over ~1 second
- ✓ Round ends and current round is cleared
- ✓ Answer board disappears on Board window
- ✓ Strike indicator resets to 0
- ✓ Host can load next question

### Test 5: Manual Score Override
**Goal**: Verify manual score editing works

**Steps**:
1. In Score Control Panel, locate "Manual Score Override" section
2. Change Team A score input to a different value (e.g., 500)
3. Click "Update" button next to Team A
4. Change Team B score input to a different value (e.g., 300)
5. Click "Update" button next to Team B

**Expected Results**:
- ✓ Team A score updates to new value on Host and Board
- ✓ Team B score updates to new value on Host and Board
- ✓ Score changes are synchronized to Board window
- ✓ Count-up animation plays on Board when scores change

### Test 6: Host-Board Synchronization
**Goal**: Verify all Phase 5 events sync to Board

**Events to verify**:
- ANSWER_REVEALED: Answer reveals on Board when Host clicks reveal
- STRIKE_ADDED: Strike appears on Board when Host adds strike
- POINTS_AWARDED: Team score updates on Board when Host awards points
- TEAM_SCORE_CHANGED: Score updates on Board when Host manually changes it

**Steps**:
1. Open Board window from Host ("Open Board Window" button)
2. Position windows side-by-side
3. Perform Test 1-5 scenarios while watching both windows

**Expected Results**:
- ✓ All answer reveals appear on Board within <100ms
- ✓ All strikes appear on Board within <100ms
- ✓ Point awards sync to Board within <100ms
- ✓ Manual score changes sync to Board within <100ms
- ✓ No visible lag between Host action and Board display

### Test 7: Complete Gameplay Flow
**Goal**: Test full game round from start to finish

**Steps**:
1. Start fresh game session
2. Configure teams
3. Load question
4. Face-off → Team A wins → Choose "Play"
5. Reveal 3 answers successfully
6. Add 1 strike (wrong answer)
7. Reveal 2 more answers
8. Add 2 more strikes (total 3)
9. Award points to Team B (other team gets points after 3 strikes)
10. Verify round ends correctly
11. Load next question to start new round

**Expected Results**:
- ✓ Complete flow works without errors
- ✓ Scores accumulate across rounds
- ✓ Strikes reset for new round
- ✓ Previous round's answers don't appear in new round
- ✓ Both windows stay synchronized throughout

### Test 8: Edge Cases

#### 8.1: Reveal All Answers
**Steps**:
1. Load a question
2. Reveal all answers without awarding points
3. Observe UI state

**Expected Results**:
- ✓ All answers revealed successfully
- ✓ All reveal buttons disabled
- ✓ Round points show total of all answers
- ✓ Can still add strikes and award points

#### 8.2: Award with Zero Points
**Steps**:
1. Load a question
2. Award points without revealing any answers
3. Observe behavior

**Expected Results**:
- ✓ Round ends even with 0 points awarded
- ✓ Team score unchanged (0 points added)
- ✓ Round clears correctly

#### 8.3: Negative Score Override
**Steps**:
1. Try to set team score to negative value (e.g., -100)
2. Click update

**Expected Results**:
- ✓ Error displayed (score cannot be negative)
- ✓ Score not changed

#### 8.4: Reveal Already Revealed Answer
**Steps**:
1. Reveal an answer
2. Try to reveal the same answer again (programmatically, since button is disabled)

**Expected Results**:
- ✓ Error thrown by service
- ✓ Round points don't double-count
- ✓ UI remains consistent

## Browser Testing
Test on the following browsers (as per research.md requirements):
- [ ] Chrome 54+
- [ ] Firefox 38+
- [ ] Edge 79+
- [ ] Safari 15.4+

## Responsive Testing
Test on the following display resolutions:
- [ ] 1920x1080 (1080p) - Board window
- [ ] 3840x2160 (4K) - Board window
- [ ] 1366x768 (typical laptop) - Host dashboard

## Performance Verification
- [ ] Answer reveal animation completes in ~500ms
- [ ] Score count-up animation completes in ~1s
- [ ] Sync latency Host→Board is <100ms (check console timestamps)
- [ ] No frame drops during animations (smooth 60fps)
- [ ] UI remains responsive during rapid interactions

## Known Limitations
Based on the implementation:
1. No undo functionality for revealed answers (by design)
2. Strikes cannot be removed once added (by design)
3. Round must be awarded to a team before loading next question
4. Manual score override requires explicit "Update" button click

## Troubleshooting

### Issue: Board window not opening
**Solution**: Check popup blocker settings, manually allow popups for localhost

### Issue: Sync events not appearing on Board
**Solution**: 
1. Check browser console for errors
2. Verify both windows are on same domain (localhost)
3. Refresh Board window to reconnect

### Issue: Animations not playing
**Solution**: 
1. Verify @angular/animations is installed
2. Check browser console for animation errors
3. Ensure provideAnimations() is in app.config.ts

### Issue: "Game not initialized" error
**Solution**: 
1. Refresh Host dashboard to reinitialize game
2. Check that initializeGame() was called in HostDashboardComponent

## Success Criteria
Phase 5 implementation is complete when:
- ✅ All 8 test scenarios pass without errors
- ✅ Synchronization works reliably (<100ms latency)
- ✅ Animations are smooth and visually appealing
- ✅ Edge cases are handled gracefully
- ✅ UI is intuitive and responsive
- ✅ No console errors during normal gameplay

## Test Results Log
Document test results here:

| Test | Date | Tester | Browser | Result | Notes |
|------|------|--------|---------|--------|-------|
| Test 1 | YYYY-MM-DD | [name] | Chrome | PASS/FAIL | |
| Test 2 | YYYY-MM-DD | [name] | Chrome | PASS/FAIL | |
| ... | | | | | |

## Next Steps After Testing
Once all tests pass:
1. ✅ Mark T109 as complete in tasks.md
2. Create demo video/screenshots of gameplay
3. Document any discovered bugs or enhancements
4. Proceed to Phase 6 (Question Management) or Phase 7 (State Recovery)
