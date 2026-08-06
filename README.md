# Family Feud Game

An original, browser-based survey game built with Angular 20. The game uses two synchronized
windows:

- `/host` is the interactive control console and the source of truth.
- `/board` is the read-only display intended for a second screen or projector.

The windows synchronize in real time through the browser's `BroadcastChannel` API. No backend,
account, or internet service is required after the application has been served.

## Current state

The complete three-round game flow is implemented:

- team names and distinct, configurable buzzer keys
- 1,828 preloaded questions plus optional JSON import and template download
- question search, preview, direct loading, and queue management
- synchronized face-off with first-buzz locking and reset
- explicit play/pass decision and playing-team display
- answer reveals, round totals, and three-strike tracking
- one explicit steal opportunity after the third strike
- unambiguous round awards and manual score correction
- ×1, ×2, and ×3 round multipliers
- synchronized final score, winner, or draw after round three
- board refresh/reopen recovery and visible host connection status
- supplied MP3 game cues plus a play/pause soundboard with mute and volume controls
- high-contrast and large-text board modes
- keyboard focus, responsive host controls, and projector layouts verified at 1080p and 4K

All P0 and P1 criteria in [PLAN.md](PLAN.md) pass. Fast Money and deployment automation remain
optional P2 work.

## Requirements

- Node.js `^20.19.0`, `^22.12.0`, or `>=24.0.0`
- npm 8 or newer
- a modern browser with `BroadcastChannel` support

A current Chromium-based browser is recommended for hosting. The host and board must run on the
same device, browser profile, and origin; `BroadcastChannel` is not a network connection between
separate computers.

## Start the game

Install dependencies:

```bash
npm install
```

Start the Angular development server:

```bash
npm start
```

The command serves the application at `http://localhost:4200`. It does not open a browser
automatically.

1. Open `http://localhost:4200/host`.
2. Click **Open Board Window** on the host.
3. Allow popups if the browser blocks the board window.
4. Move the board window to the second display or projector and make it full screen.
5. Confirm that the board shows **Connected**.

You can also open `http://localhost:4200/board` manually in another window in the same browser
profile.

## Set up a game

### 1. Configure teams

Open the host's **Setup** tab.

- Enter a name for Team A and Team B.
- Click each buzzer-key field and press the desired key.
- Use two distinct keys. The defaults are `a` for Team A and `l` for Team B.
- Function keys F1–F12 and duplicate keys are rejected.

The keyboard connected to the host computer is the contestant buzzer. Keep the host window
focused during each face-off.

### 2. Configure the board and sound

The **Setup** tab also provides:

- **High Contrast Mode**
- **Large Text Mode**
- **Show Connection Status**
- **Mute/Unmute sound cues**
- **Cue volume**

These settings are controlled by the host. Audio playback never blocks gameplay if sound is
unavailable.

The **Game Control** tab includes a soundboard for all files in `public/sounds`. Click a sound to
play it, click it again to pause, or use **Stop** to reset the current manual track. The theme and
Fast Money reveal are available as manual cues. These sounds also run automatically at the
relevant game moments:

- **Good Answer** when the host reveals an answer
- **Strike** when the host adds a strike
- **Applause** when round points are awarded or a steal succeeds
- **Try Again** when a steal misses

The soundboard and automatic cues share the same mute and volume settings. Sound plays from the
host device, so connect the host computer to the room speakers.

### 3. Choose questions

Open the **Questions** tab to browse the preloaded library and start playing immediately. No
question file is required.

To create a custom pack, choose **Download questions.json template**, edit the downloaded file,
then choose **Import your questions.json**. Imported questions are added to the library and shown
first. Each library item can be:

- **Previewed** without loading it onto the board
- **Queued** for later rounds
- **Loaded** immediately when no round is active

The **Next Question** queue action is intentionally disabled during an active round and after
game over.

## How to play

### 1. Load the round

Load a question directly from the library or select **Next Question** from the queue. The board
shows the question and numbered answer slots without rendering hidden answer text or points.

The game has three rounds:

| Round | Multiplier |
| --- | ---: |
| 1 | ×1 |
| 2 | ×2 |
| 3 | ×3 |

### 2. Run the face-off

1. On **Game Control**, click **Start Face-off**.
2. The first team to press its configured key wins the face-off.
3. Later keypresses are ignored.
4. Use **Reset Buzzers** if the face-off needs to be rerun.
5. Ask the winning team whether it wants to play or pass, then click **PLAY** or **PASS**.

Both host and board identify the face-off winner, the decision, and which team is playing.

### 3. Reveal answers and record misses

- For a correct response, click **Reveal** beside the matching answer.
- An answer can be revealed only once.
- Revealed points are added to the round total.
- For an incorrect response, click **Add Strike**.

Strike controls become active only after play/pass is decided. The third strike automatically
moves the round into the steal phase.

### 4. Resolve the round

If the playing team completes the round before three strikes, use **Award to _Team Name_**.

After three strikes, the opposing team receives one steal attempt:

- Click **Confirm steal for _Team Name_** if the steal succeeds.
- Click **Missed steal — award _Team Name_** if it fails.

The host shows the exact calculation before awarding:

```text
revealed round points × round multiplier = awarded points
```

An award ends the round and can be applied only once. Manual score overrides remain available
for corrections and stay synchronized with the board.

### 5. Continue and finish

After rounds one and two:

1. Open **Questions**.
2. Load another question directly or use **Next Question**.
3. Repeat the face-off, play/pass, reveal, strike, and award flow.

After round three, the host and board show the final score and the winner or draw. Further
question loading is disabled for that game.

To start a completely new session, refresh the host and accept the active-game navigation
warning. Refresh or reopen the board if it does not immediately show the new setup state.
Refreshing the host resets the in-memory game state.

## Question file format

Question files are JSON objects. Each key is a question, and its value is an array containing
one to eight `[answer, points]` pairs:

```json
{
  "Name something you find in a kitchen": [
    ["Refrigerator", 45],
    ["Stove", 32],
    ["Sink", 18],
    ["Microwave", 5]
  ],
  "Name a popular pet": [
    ["Dog", 65],
    ["Cat", 28],
    ["Fish", 4],
    ["Bird", 3]
  ]
}
```

Import rules:

- question and answer text must be non-empty
- each point value must be a positive, finite number
- a question can contain at most eight answers
- duplicate questions are rejected after the first occurrence
- HTML entities are decoded
- valid answers are sorted from highest to lowest points

The import result reports accepted questions and any validation warnings.

## Host and board responsibilities

### Host

The host changes game state and contains all controls:

- team and buzzer setup
- question library and queue
- face-off and play/pass controls
- question visibility
- answer reveals
- strikes and steals
- scoring and manual correction
- board accessibility, connection-status, and sound settings

### Board

The board is read-only. It displays:

- connection health
- round number, multiplier, and round total
- team names and scores
- question or current decision
- hidden/revealed answer slots
- face-off state and winner
- play/pass and steal messaging
- strikes
- final winner or draw

If the host closes, the board retains the last state and reports that the host window is
required. Reopening the board requests and restores the host's current state.

## Troubleshooting

### The board window does not open

Allow popups for `localhost`, or open `http://localhost:4200/board` manually in another window.

### The board does not connect

- Keep the host window open.
- Confirm both windows use the same origin and browser profile.
- Do not use a private window for only one side.
- Refresh or reopen the board to request the current host state.

### A buzzer key does not respond

- Confirm **Start Face-off** shows that the buzzers are active.
- Keep focus on the host window.
- Verify that the two teams have different, non-function keys.
- Use **Reset Buzzers** before rerunning a face-off.

### Next Question is disabled

Finish the current round first. It also remains disabled after the third round because the game
is over.

### Sound is silent

Check the mute and volume controls under **Setup**. Browsers may require a host interaction before
starting Web Audio; cue failures are non-blocking.

## Development and verification

Build the production application:

```bash
npm run build
```

Build output is written to `dist/AngularSpecKitTemplate/browser/`.

Run the maintained unit suite:

```bash
npm run test:unit
```

Run the synchronized host/board Playwright suite:

```bash
npm run test:e2e
```

Run evidence mode with screenshots, traces, and page videos:

```bash
npm run test:evidence
```

Run the standard completion gate:

```bash
npm run verify
```

The current verified baseline is 10 unit tests and 16 synchronized browser scenarios. Evidence
is written under `.artifacts/playwright/evidence/`.

## Architecture

- Angular 20 standalone components with zoneless change detection
- TypeScript and RxJS state management
- Angular Material host controls
- `GameStateService` as the host-owned source of truth
- `BroadcastChannel` synchronization through `SyncService`
- full-state snapshots rendered by the read-only board
- synthesized Web Audio feedback with non-blocking error handling
- no backend or production database

Project structure:

```text
src/app/
├── components/
│   ├── host/       # Interactive host dashboard and controls
│   ├── board/      # Read-only projector display
│   └── shared/     # Scores and connection status
├── models/         # Game, round, question, and synchronization types
├── services/       # State, sync, questions, buzzer, validation, and audio
└── utils/          # Key-conflict and text helpers
```

Additional design and acceptance details are available in:

- [PLAN.md](PLAN.md)
- [Game specification](specs/001-family-feud-game/spec.md)
- [Data model](specs/001-family-feud-game/data-model.md)
- [Synchronization contract](specs/001-family-feud-game/contracts/sync-events.md)
- [Project constitution](.specify/memory/constitution.md)

## Visual and content direction

The game uses an original deep-blue and gold television quiz-show style. It does not include
third-party logos, exact television sets, copyrighted theme music, or branded visual assets.
