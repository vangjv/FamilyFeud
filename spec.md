## 1) Product overview

Build an **Angular 21+ single-page app** that runs a **Family Feud–style game** locally in a browser with **two synchronized UIs**:

* **Host UI** (controlled by the host; shows correct answers + point values; manages game flow)
* **Contestant UI** (a separate **popup window** that you can drag to a second screen and share; looks like the classic board)

Both views are part of the same SPA and stay in sync in real time.

---

## 2) App structure

### Routes

* `/host` — host console (primary control surface)
* `/board` — contestant/board display (opened by host in a popup)

### Window syncing (same machine, same browser profile)

Use one of:

* **BroadcastChannel API** (recommended; simple, modern)
* fallback: `window.postMessage` between opener and popup

**Requirement:** if the popup reloads, it should re-request current game state from host and resume.

---

## 3) Question bank (input data)

You attached a JSON question collection where:

* top-level is a dictionary/object keyed by **question text**
* each value is an array of `[answerText, points]` pairs 

Notable data-quality considerations you’ll want the app to handle:

* Some strings include HTML entities like `&x22;` in the question text 
* At least one entry appears malformed (example shows `["Air Bud"],3]` instead of `["Air Bud",3]`) 

**Spec requirement:** implement a **Question Import/Validation step** on load:

* decode common entities (at minimum `&x22;` → `"`)
* validate every answer pair is exactly `[string, number]`
* invalid questions are skipped and surfaced to host in an “Import Warnings” panel

---

## 4) Core game flow (MVP)

### A. Setup

Host enters:

* Team A name
* Team B name
* (Optional) score target (default: none; manual control)

Host selects the round type (MVP supports the main “single question / strikes” round):

* **Main Round** (standard board reveal + 3 strikes)

### B. Question selection

Host can:

* browse/search questions (filter by substring on question text)
* preview answers + points
* add selected question to a “Game Queue”
* start next queued question

### C. Face-off (buzzer)

For each question:

1. Host clicks **“Start Face-off”**
2. Board shows question; answers hidden
3. Teams buzz in using dedicated keystrokes (configurable)

**Buzzer requirements**

* Each team has one buzzer key (default example: `A` for Team A, `L` for Team B)
* First keypress after face-off opens “wins”
* Board shows which team won the buzz
* Host can **reset buzzers** (for re-do)

### D. Play / Pass decision

After face-off winner is known:

* Host records whether the winning team chooses **Play** or **Pass**
* Board displays the choice in a show-like way (“PLAY” / “PASS”)

### E. Answering + reveals + strikes

During play:

* Host enters/chooses an answer to reveal from the answer list

  * (MVP) host reveals from the known list (no NLP matching required)
* When revealed:

  * Board flips that slot to show answer text + points
  * Running round points total updates
* Host can add a **Strike**

  * board animates/indicates strike count (1–3)
* On 3 strikes: round ends; host chooses winner of round points (or sets manually)

### F. Scoring

Maintain:

* Team A total score
* Team B total score
* Round points (current question) accumulator

Host actions:

* “Award round points to Team A/B”
* “Override team score” (admin control)

---

## 5) Host UI specification

### Sections

1. **Game Setup**

   * Team names
   * Buzzer key mapping (editable, with conflict detection)
2. **Question Library**

   * search box
   * list of questions
   * detail preview (answers + values visible)
   * “Add to Queue”
3. **Game Control / Round Control**

   * Start round / Next question
   * Start face-off / Reset buzzers
   * Set Play/Pass
   * Reveal answer (list of unrevealed answers)
   * Strike button
   * Award points / End round
4. **Data Health / Import Warnings**

   * list malformed questions detected during validation (from the JSON issues above) 

### Host-only visibility

* Host sees answers and point values at all times.
* Contestant UI never shows unrevealed answers.

---

## 6) Contestant (board) UI specification

### Visual layout (show-like)

* Top: current question text
* Middle: answer board with N slots (dynamic based on question)

  * unrevealed slots show a number only (1..N)
  * revealed slot shows ANSWER + POINTS
* Sides: strike indicators (0–3)
* Bottom: team names + total scores
* Face-off status area:

  * “BUZZ IN!”
  * “TEAM A WINS!” etc.
  * “TEAM A CHOOSES: PLAY/PASS”

### Behavior

* Board is **read-only**
* Animations are optional in MVP, but transitions should be clear (reveal, strike, face-off winner, play/pass)

---

## 7) State model & events (recommended approach)

### Single source of truth

* Host window owns authoritative `GameState`
* Board window subscribes and renders

### Minimal `GameState` shape

* `teams: { id, name, score, buzzerKey }[]`
* `round: { questionId, questionText, answers: {text, points, revealed}[], strikes, roundPoints, phase }`
* `phase` enum: `SETUP | QUESTION_LOADED | FACEOFF | DECISION | PLAYING | ROUND_ENDED`
* `buzz: { locked: boolean, winnerTeamId?: string, timestamp?: number }`
* `queue: questionId[]`

### Event types (host → board)

* `STATE_SYNC` (full state snapshot)
* `PHASE_CHANGED`
* `BUZZER_LOCKED`
* `ANSWER_REVEALED`
* `STRIKE_ADDED`
* `PLAY_PASS_SET`
* `SCORES_UPDATED`

Board → host (only if needed)

* `BOARD_READY` (request state)
* `RESYNC_REQUEST`

---

## 8) Non-functional requirements

* Runs entirely in-browser (no backend required for MVP)
* Works offline after initial load (optional: PWA later)
* Responsive enough for 1080p/4K display on a projector/TV
* Prevent accidental navigation:

  * host gets a “Are you sure you want to leave?” guard during active round
* Accessibility basics:

  * high contrast mode toggle
  * large-text toggle for board

---

## 9) Acceptance criteria (MVP)

1. Host can load the provided question JSON and browse questions; malformed entries are flagged and skipped (not crashing the app). 
2. Host can open a contestant popup (`/board`) and it stays synchronized with host actions.
3. Face-off buzzer works via keystrokes; first buzz locks; host can reset.
4. Host can set Play/Pass and board displays it.
5. Host can reveal answers one-by-one; board shows text + points; round points tally updates.
6. Host can add strikes; board displays up to 3.
7. Host can award round points to a team; total score updates on both screens.

---

## 10) Explicitly out of scope (for MVP, but easy later)

* Fast Money round
* Automatic “typed answer matching” (fuzzy matching / synonyms)
* Multi-device syncing over network (would require a small server or WebRTC signaling)
* Sound effects package / licensed visuals (you can still do “inspired-by” styling)

---

If you want, I can turn this into a more formal “developer-ready” spec doc (components list, Angular module breakdown, exact event payloads, and a UI wireframe checklist) using the same requirements above.
