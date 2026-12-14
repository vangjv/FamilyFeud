# Phase 3 Testing Guide

> This is the original manual checklist for the setup and synchronization story. The automated
> gates (`npm run build`, `npm run test:unit`, `npm run test:e2e`, `npm run test:evidence`) are
> the source of truth; see `.logs/latest.md` for the latest results. Where the steps below
> differ from the current app, the notes marked "Now:" apply.

## Manual Testing Steps for User Story 1

### Prerequisites
1. Start the development server: `npm start`
2. Open browser to `http://localhost:4200/host`

### Test 1: Host Dashboard Loads
**Expected Result:**
- ✅ Host Console displays with the "Host Console" header
- ✅ Two team score cards showing "Team A" and "Team B" with 0 points
- ✅ "Open Board Window" button is visible
- ✅ Team Configuration section is displayed
- ✅ Question Library section is displayed
- ✅ Now: team setup is on the **Setup** tab and the library on the **Questions** tab

### Test 2: Team Name Configuration
**Steps:**
1. Click on "Team A" name input field
2. Change name to "Smiths"
3. Click on "Team B" name input field
4. Change name to "Jones"

**Expected Result:**
- ✅ Team names update in both the input fields and the score cards above
- ✅ Changes are immediately visible (no save button required)
- ✅ Team names are trimmed of whitespace
- ✅ Cannot enter names longer than 50 characters

### Test 3: Buzzer Key Configuration
**Steps:**
1. Click on Team A's "Buzzer Key" input field
2. Press the "Q" key
3. Click on Team B's "Buzzer Key" input field
4. Press the "P" key

**Expected Result:**
- ✅ Team A's buzzer key changes to "Q"
- ✅ Team B's buzzer key changes to "P"
- ✅ No conflict warning appears

### Test 4: Buzzer Key Conflict Detection
**Steps:**
1. Click on Team A's "Buzzer Key" input field
2. Press the "Z" key
3. Click on Team B's "Buzzer Key" input field
4. Press the "Z" key (same as Team A)

**Expected Result:**
- ✅ Yellow warning box appears with message: "Both teams cannot use the same key: 'Z'"
- ✅ Conflict remains visible until a different key is chosen

### Test 5: Reserved Key Detection
**Steps:**
1. Click on Team A's "Buzzer Key" input field
2. Press the "F1" key

**Expected Result:**
- ✅ A warning appears and the key is not saved. Now: every non-printable key (function keys,
  Space, Enter, Tab, Esc, arrows, modifiers) is rejected

### Test 6: Question Import from JSON
**Steps:**
1. Locate a sample JSON file (format: `{"Question?": [["Answer", 45], ["Another", 23]]}`)
2. Click **Import JSON** on the Questions tab
3. Select the JSON file

**Expected Result:**
- ✅ Green success message shows number of imported questions
- ✅ If there are invalid questions, yellow warning shows count of skipped questions
- ✅ Question list appears below showing all imported questions
- ✅ Each question shows its text and number of answers
- ✅ Total question count updates

### Test 7: Question Import Validation
**Steps:**
1. Create a JSON file with malformed data:
   ```json
   {
     "Valid Question?": [["Answer1", 50], ["Answer2", 30]],
     "": [["Answer", 10]],
     "Bad Answer Question?": [["Text only"], ["Another", 20]]
   }
   ```
2. Import this file

**Expected Result:**
- ✅ Valid questions are imported successfully
- ✅ Invalid questions are listed in the warnings section with reasons:
  - Empty question text
  - Malformed answer format
- ✅ HTML entities (like `&#x22;`) are decoded automatically

### Test 8: Open Board Window
**Steps:**
1. Click "Open Board Window" button

**Expected Result:**
- ✅ New popup window opens (1920x1080)
- ✅ Window shows "Family Feud" header
- ✅ Window displays team names "Smiths" and "Jones" (from Test 2)
- ✅ Team scores show 0 for both teams
- ✅ Now: the connection indicator is off by default; turn on **Show Connection Status** in
  Setup to see "Connected"

### Test 9: Real-time Synchronization
**Steps:**
1. With Board window open, go back to Host window
2. Change Team A name to "Testing Team"
3. Switch to Board window

**Expected Result:**
- ✅ Board window updates automatically without refresh
- ✅ Team A name changes to "Testing Team" on Board
- ✅ Update happens within 100ms (nearly instant)

### Test 10: Board Reconnection
**Steps:**
1. With Board window open and showing data
2. Refresh the Board window (F5)

**Expected Result:**
- ✅ Board window may show its waiting state briefly
- ✅ Board automatically requests state from Host
- ✅ All team names and scores reappear
- ✅ Connection status (when shown) returns to "Connected"

### Test 11: Heartbeat Monitoring
**Steps:**
1. With Board window open
2. Close the Host window
3. Wait 10+ seconds
4. Check Board window

**Expected Result:**
- ✅ Connection status (when shown) changes to "Disconnected"
- ✅ Last known state (team names, scores) remains visible
- ✅ No errors in console

### Test 12: Multiple Question Imports
**Steps:**
1. Import first JSON file with 5 questions
2. Import second JSON file with 10 questions

**Expected Result:**
- ✅ Total question count shows 15
- ✅ All questions from both imports are listed
- ✅ Duplicate questions are detected and skipped with warning

## Success Criteria Checklist

Based on spec.md success criteria:

- [ ] **SC-001**: Team name changes reflect in both Host and Board within 100ms
- [ ] **SC-004**: Question import succeeds for 95%+ of valid questions, with clear warnings for invalid ones
- [ ] **SC-005**: Buzzer key conflicts are detected and displayed to host before game starts

## Browser Compatibility Testing

Test the above in:
- [ ] Chrome 54+
- [ ] Firefox 38+
- [ ] Edge 79+
- [ ] Safari 15.4+

## Known Limitations (Per Constitution)

- Now: the game is saved in the browser's local storage; reopening `/host` restores it, and a
  second `/host` tab opens in standby
- Automated unit and Playwright suites cover the full flow
- Board is read-only - all controls are Host-side only

## Host shortcuts and corrections

On the **Game Control** tab: `1` to `8` reveal an answer, `S` or `X` add a strike, `Z` or
`Ctrl+Z` undoes the last action. Shortcuts are off while typing in a field and never fire for a
key assigned as a buzzer. Undo, **Hide** on an answer row, and the **Corrections** panel (remove
strike, switch playing team, discard question) fix mistakes; see README.md for details.
