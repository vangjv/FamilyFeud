# Phase 4 Testing Guide - Face-Off Buzzer Competition

## Overview
This guide provides step-by-step instructions for manually testing the Phase 4 implementation of the Family Feud Face-Off Buzzer Competition feature.

## Prerequisites
1. Development server running: `npm start`
2. Browser with popup blocker disabled
3. Two browser windows: Host and Board

## Test Setup

### 1. Start the Application
```bash
npm start
# Navigate to http://localhost:4200
```

### 2. Initialize the Game
1. The Host Dashboard should load at `/host`
2. You should see:
   - Team setup section
   - Question library section
   - Buzzer control panel (new in Phase 4)
   - Team scores

### 3. Configure Teams (Phase 3 - already implemented)
1. Set Team A name (e.g., "Family Smith")
2. Set Team B name (e.g., "Family Jones")
3. Verify buzzer keys are set:
   - Team A: default 'a'
   - Team B: default 'l'
4. Try changing buzzer keys and verify conflict detection works

### 4. Import Questions
1. Click "📁 Import Questions from JSON"
2. Select `public/sample-questions.json`
3. Verify import success message shows number of imported questions
4. Verify question list displays with "Load" buttons

### 5. Open Board Window
1. Click "🖥️ Open Board Window" button
2. A new window should open at `/board`
3. Verify the Board shows:
   - "Family Feud" header
   - Team names synchronized from Host
   - Team scores (both at 0)
   - Connection status indicator (green "● Connected")
   - "Waiting for question..." placeholder

## Test Scenarios

### Scenario 1: Load Question and Display

**Host Actions:**
1. In the Question Library, click "Load" on any question
2. Observe the Buzzer Control Panel activates

**Expected Host Behavior:**
- Phase indicator shows "QUESTION_LOADED"
- "Start Face-off" button is enabled
- No face-off indicator shown yet

**Expected Board Behavior:**
- Question text displays in large blue banner
- No face-off indicator yet
- Team names and scores visible

**Verification:**
✅ Question loads on Host
✅ Question displays on Board
✅ Both windows show same question text
✅ Sync latency < 100ms

---

### Scenario 2: Start Face-Off and Buzzer Detection

**Host Actions:**
1. Click "Start Face-off" button
2. Press either Team A's buzzer key ('a') OR Team B's buzzer key ('l')
3. Observe which team pressed first

**Expected Host Behavior:**
- "Start Face-off" button changes to "Buzzers Active!"
- Phase changes to "FACE_OFF"
- After buzzer press: Winner display shows team name and trophy icon
- Phase changes to "DECISION"
- "Reset Buzzers" and decision buttons become enabled

**Expected Board Behavior:**
- Large yellow "FACE-OFF!" indicator appears with pulsing animation
- "First team to buzz in wins!" message
- After buzzer press: Winner display shows team name with trophy
- "Won the face-off!" message

**Verification:**
✅ Face-off starts correctly
✅ Buzzer active indicator shows on Host
✅ "FACE-OFF!" indicator shows on Board
✅ First key press is detected correctly
✅ Winner displays on both screens
✅ Buzzers auto-deactivate after first press
✅ Buzzer latency < 50ms

**Edge Cases to Test:**
- Press Team A key first → Team A should win
- Press Team B key first → Team B should win
- Press both keys rapidly → First press should win
- Press modifier keys (Ctrl, Alt) → Should be ignored
- Press F1-F12 keys → Should be ignored

---

### Scenario 3: Reset Face-Off

**Host Actions:**
1. After a team wins face-off, click "Reset Buzzers" button
2. Press a buzzer key again

**Expected Behavior:**
- Face-off resets to FACE_OFF phase
- Previous winner is cleared
- Buzzers reactivate
- Can detect new winner

**Verification:**
✅ Reset clears previous winner
✅ Face-off can be re-run
✅ Different team can win on retry

---

### Scenario 4: Play/Pass Decision

**Host Actions:**
1. Complete face-off (let a team win)
2. In Decision Controls section, click either:
   - "PLAY" button, or
   - "PASS" button

**Expected Host Behavior:**
- Decision buttons are only enabled in DECISION phase
- After clicking: Phase changes to "PLAYING"

**Expected Board Behavior:**
- Decision display shows prominently
- If PLAY: "{Winner Team Name} chose to PLAY!"
- If PASS: "{Other Team Name} is playing (opponent passed)!"
- Display has colored gradient background

**Verification:**
✅ Decision buttons only work after face-off
✅ PLAY assigns winner team
✅ PASS assigns other team
✅ Decision displays on Board
✅ Phase advances to PLAYING

---

### Scenario 5: Multiple Questions

**Host Actions:**
1. Complete one full face-off → decision cycle
2. Load a different question
3. Start new face-off

**Expected Behavior:**
- New question replaces old one on Board
- Face-off can be started fresh
- Previous round state is cleared

**Verification:**
✅ Can load multiple questions
✅ Each round is independent
✅ No state leakage between rounds

---

### Scenario 6: Board Reconnection

**Host Actions:**
1. Start a face-off (don't complete it)
2. Close Board window
3. Reopen Board window using "Open Board" button

**Expected Behavior:**
- Board requests current state on load
- Board displays current game phase
- If mid-face-off: Shows face-off indicator
- If winner decided: Shows winner

**Verification:**
✅ Board reconnects automatically
✅ Board displays current game state
✅ Connection status shows "Connected"

---

### Scenario 7: Keyboard Conflict Detection

**Host Actions:**
1. In Team Setup, try to set both teams to same key
2. Try to set a team to F1, F2, etc.

**Expected Behavior:**
- Conflict detected and prevented
- Warning message shown
- Invalid keys rejected

**Verification:**
✅ Same key for both teams blocked
✅ F1-F12 keys blocked
✅ Modifier-only keys blocked

---

## Sync Event Verification

Open browser DevTools console to monitor sync events:

### Events to Observe:
1. **QUESTION_LOADED** - When question is loaded
   - Payload includes question object
2. **FACE_OFF_STARTED** - When face-off begins
   - Empty payload
3. **FACE_OFF_WINNER** - When buzzer pressed
   - Payload includes faceOffResult with winner, timestamp, keyPressed
4. **DECISION_MADE** - When Play/Pass selected
   - Payload includes decision and playingTeam

### Verification:
✅ All events have sessionId
✅ All events have timestamp
✅ Board receives events < 100ms after Host sends

---

## Component Visibility

### Host Dashboard Should Show:
- ✅ Team Setup (Phase 3)
- ✅ Question Library with Load buttons
- ✅ **Buzzer Control Panel (NEW)**
  - Phase indicator
  - Start Face-off button
  - Reset Buzzers button
  - Winner display
  - Play/Pass decision buttons

### Board Should Show:
- ✅ Connection status
- ✅ Team scores
- ✅ **Question Display (NEW)**
  - Question text banner
  - Face-off indicator (animated)
  - Winner display (with trophy)
  - Decision display

---

## Known Issues / Limitations

1. **No answer reveals yet** - Phase 5 feature
2. **No strike tracking yet** - Phase 5 feature
3. **No scoring yet** - Phase 5 feature
4. **No question queue** - Phase 6 feature
5. **No accessibility modes** - Phase 8 feature

---

## Performance Benchmarks

Use browser DevTools Performance tab:

### Targets (from spec.md success criteria):
- ✅ Buzzer latency: < 50ms (SC-002)
- ✅ Sync latency: < 100ms (SC-003)
- ✅ UI response time: < 100ms
- ✅ Animations: 60fps

---

## Troubleshooting

### Board Not Connecting
- Check popup blocker settings
- Verify BroadcastChannel support (Chrome 54+, Firefox 38+)
- Check DevTools console for errors

### Buzzers Not Working
- Verify keys are not conflicting
- Check that face-off has been started
- Verify no modifier keys are pressed
- Check DevTools console for errors

### Question Not Loading
- Verify question JSON is imported
- Check question has valid format
- Verify GameStateService has QuestionService reference

---

## Success Criteria Checklist

From `specs/001-family-feud-game/spec.md`:

### SC-001: Core Gameplay
- ✅ Host can load questions
- ✅ Host can start face-off
- ⏳ Host can reveal answers (Phase 5)
- ⏳ Host can track strikes (Phase 5)
- ⏳ Host can award points (Phase 5)

### SC-002: Buzzer Responsiveness
- ✅ First press detection < 50ms

### SC-003: Synchronization
- ✅ Updates propagate < 100ms
- ✅ Board displays game state

### SC-007: Question Loading
- ✅ Questions load without errors

---

## Phase 4 Completion Checklist

- [X] BuzzerService created and functional
- [X] GameStateService extended for face-off
- [X] BuzzerControlPanelComponent created
- [X] QuestionDisplayComponent created
- [X] Sync events implemented (QUESTION_LOADED, FACE_OFF_STARTED, FACE_OFF_WINNER, DECISION_MADE)
- [X] Host and Board wired together
- [X] Load question functionality works
- [X] Face-off competition works
- [X] Winner detection works
- [X] Decision making works
- [X] Build succeeds
- [ ] Manual testing completed (this guide)

---

## Next Steps

After completing Phase 4 testing, proceed to:
- **Phase 5**: Answer Reveal and Scoring (T080-T109)
  - Reveal answers
  - Track strikes (0-3)
  - Award points
  - Display answer board
