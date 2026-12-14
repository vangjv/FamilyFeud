# Family Feud Game

An original, browser-based survey game built with Angular 20. The game uses two synchronized
windows:

- `/host` is the interactive control console and the source of truth.
- `/board` is the read-only display intended for a second screen or projector.

The windows synchronize in real time through the browser's `BroadcastChannel` API. No backend,
account, or internet service is required after the application has been served.

## Current state

The complete game flow is implemented:

- team names and distinct, configurable buzzer keys
- 1,828 preloaded questions plus optional JSON import and template download
- question search (question and answer text), category filter, preview, direct loading, and a
  reorderable queue with used/queued markers
- a one-screen host console with a next-step bar, keyboard shortcuts, and undo
- synchronized face-off with first-buzz locking, reset, and manual host control
- explicit play/pass decision and playing-team display
- answer reveals, round totals, and three-strike tracking
- one steal opportunity after the third strike
- a "round over" state that keeps the question and answers on screen for the reveal of the
  remaining answers
- corrections: undo, hide an answer, remove a strike, switch the playing team, discard a
  question, validated score override
- 1 to 10 rounds per game (default 3) with x1, x2, x3 multipliers, and a sudden-death tiebreak
  after a draw
- synchronized final score, winner, or draw
- the game is saved in the browser, so a host refresh restores it and the board keeps its picture
- only one host tab controls a game; a second tab opens in standby and can take over
- supplied MP3 game cues plus a play/pause soundboard with mute and volume controls
- high-contrast and large-text board modes
- projector layouts verified at 1080p and 4K

See [PLAN.md](PLAN.md) for the acceptance criteria and their evidence. Cloudflare deployment
automation is available; Fast Money remains optional P2 work.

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
5. Confirm that the board shows the team names and **Waiting for the host** card.

You can also open `http://localhost:4200/board` manually in another window in the same browser
profile.

## Set up a game

### 1. Configure teams

Open the host's **Setup** tab.

- Enter a name for Team A and Team B (up to 50 characters, and the two names must differ).
- Click each buzzer-key field and press the desired key.
- Use two distinct keys. The defaults are `a` for Team A and `l` for Team B.
- Only single printable characters (letters, digits, punctuation) are accepted. Space, Enter,
  Tab, Esc, arrows, modifier keys, function keys, and duplicate keys are rejected with a message.

The keyboard connected to the host computer is the contestant buzzer. A buzz counts while the
buzzers are open, whichever host tab is showing, but never while the host is typing in a text
field. Holding a key down does not buzz again after a reset.

### 2. Configure the board, sound, and game length

The **Setup** tab also provides:

- **High Contrast Mode** and **Large Text Mode** (these change the board only)
- **Show Connection Status** (a small sync indicator on the board; off by default)
- **Sound cues** on/off and **Volume**
- **Rounds per game** (1 to 10, default 3)
- a danger zone: **New game** (keeps teams and settings), a fresh new game (also resets team
  names and keys), **End game now**, and **Reset everything**. Each asks for confirmation.

Audio playback never blocks gameplay if sound is unavailable.

The **Game Control** tab includes a soundboard for all files in `public/sounds`. Click a sound to
play it, click it again to pause, or use **Stop** to reset the current manual track. These sounds
also run automatically at the relevant game moments:

- **Good Answer** when the host reveals an answer
- **Strike** when the host adds a strike
- **Applause** when round points are awarded or a steal succeeds
- **Try Again** when a steal misses

The soundboard and automatic cues share the same mute and volume settings. Sound plays from the
host device, so connect the host computer to the room speakers.

### 3. Choose questions

Open the **Questions** tab to browse the preloaded library and start playing immediately. No
question file is required.

- Search matches question text and answer text; the category list narrows the library.
- **Preview** shows a question's answers without loading it.
- **Queue** adds it to the queue; the queue can be reordered and items removed.
- **Load now** loads it immediately when no round is in progress.
- Questions already played or queued are marked.

To create a custom pack, download the template, edit it, then choose **Import JSON**. Imported
questions are added to the library, shown first, and kept in the browser for later sessions.

## How to play

The bar at the top of **Game Control** always names the current step and offers the next action
as its main button.

### 1. Load the round

Load a question from the library or the queue. The question arrives **hidden**: the board shows
the numbered answer slots but not the question, and never contains hidden answer text or points.
Click **Show question** when you are ready to read it out; it then stays on the board for the
whole round. A question loaded by mistake can be discarded before play starts; that does not use
up the round.

Round multipliers are x1, x2, then x3 for the third and every later round. A tiebreak round is
x1.

### 2. Run the face-off

1. Open the buzzers. The board shows that buzzers are open.
2. The first team to press its key wins the face-off; later presses are ignored.
3. Reset the buzzers to rerun the face-off, mark a wrong face-off answer (an X on the board
   that does not count as a strike), or give control to a team by hand.
4. Ask the winning team whether it wants to play or pass, then click **Play** or **Pass**.

### 3. Reveal answers and record misses

- For a correct response, click **Reveal** beside the answer, or press its number key.
- Revealed points are added to the round bank.
- For an incorrect response, click **Add strike** (or press `S` or `X`). A second click within
  0.4 seconds is ignored, so a double-click adds one strike.

The third strike moves the round to the steal.

### 4. Resolve the round

- If the playing team clears the board or you end the round, use the **Award** action.
- In the steal, either reveal the stolen answer with **Steal with this** on its row, or use
  **Steal succeeded** / **Steal missed** when no reveal is wanted.

The host shows the calculation (`bank x multiplier`) before awarding. Awarding an empty bank,
discarding a question, and ending the final round while answers are still hidden each ask for a
second click to confirm.

After the award the round is **over but still on screen**: the board shows who got the points,
and you can reveal the remaining answers one by one or all at once. These reveals do not score.

### 5. Continue and finish

Load the next question (from the next-step bar, the queue, or the library) to start the next
round. After the last round, finish the game: the host and board show the final score and the
winner. If the scores are level you can start a sudden-death tiebreak round instead of ending in
a draw.

Use **New game** on the **Setup** tab to play again.

## Host shortcuts and corrections

Shortcuts work on the **Game Control** tab only, never while typing in a field, and never for a
key that is assigned as a buzzer key (the buzzer always wins).

| Key | Action |
| --- | --- |
| `1` to `8` | Reveal that answer (board order) |
| `S` or `X` | Add a strike (a face-off miss during the face-off) |
| `Z` or `Ctrl+Z` | Undo the last action |

Corrections:

- **Undo** (header button or `Z`) steps back through up to 50 actions, including reveals,
  strikes, the third strike, awards, and steals. The button names what it will undo.
- **Hide** on a revealed answer's row takes it back off the board and out of the bank.
- The **Corrections** panel can remove a strike, switch the playing team, and discard the
  question without counting the round.
- Each team's score has plus/minus buttons and an override field. The override accepts whole
  numbers from 0 to 99999; empty, decimal, negative, and larger values are rejected with a message and the score is left unchanged.

## Saving, refresh, and a second host tab

- The host saves the game to the browser's local storage after every action. Refreshing or
  reopening `/host` restores teams, scores, the round in progress, the queue, and settings.
  Buzzers are closed after a restore and the undo history starts again.
- The board keeps showing the last state while the host reloads and reconnects on its own.
- If `/host` is opened in a second tab, that tab goes into **standby** and does not affect the
  board. **Take over** makes it the active host and puts the other tab in standby.
- **Reset everything** on the Setup tab clears the saved game.

## Deploy to Cloudflare

The app uses **Cloudflare Workers static assets**, following the deployment pattern in
WhoWantsToBeARich: a Node deployment script, local Wrangler CLI, and `wrangler.toml`.
Cloudflare Pages can also host an Angular SPA, but Workers matches the existing reference
project and needs no Worker source file, SSR adapter, database, or runtime backend.

### Configuration and prerequisites

- Use Node.js **22.12+ (22.x) or 24+** for deployment; Wrangler requires Node 22 or newer.
- Run `npm ci` to install the locked development tools, including Wrangler.
- Create a Cloudflare account with Workers enabled.
- The default Worker name is `family-feud`. Change `name` in [wrangler.toml](wrangler.toml)
  before deploying if you need a different name.

The dependency lock aligns Angular framework/compiler packages on the same patch and uses
ngx-layout 20, whose peer requirements match Angular/CDK 20. This avoids the previous
animations/core and ngx-layout/CDK peer conflicts during a clean `npm ci`.

Angular's production output is `dist/AngularSpecKitTemplate/browser`; this casing must match
`assets.directory` in [wrangler.toml](wrangler.toml), especially on Linux/CI.
`not_found_handling = "single-page-application"` serves `index.html` for unmatched navigation
requests, allowing direct visits and refreshes at `/host` and `/board`. Deploy the `browser`
directory, not its parent. Assets such as questions, fonts, and sounds are included by Angular.

### Local deployment

```powershell
# One-time authentication; opens a browser
npx wrangler login

# Build production assets and publish
npm run deploy

# Build and upload a public version URL without changing production traffic
npm run deploy:preview

# Build and validate locally; no upload, account, or login required
npm run deploy:dry-run

# Optional: reuse a previously verified production build
npm run deploy -- --skip-build
```

The script runs from the repository root even when invoked from another directory, stops on
build/CLI errors, checks for `index.html`, and invokes installed CLIs directly through Node
(including on Windows). Angular cleans its output during a normal build. `--skip-build`
deliberately trusts the existing output; it does not verify its age or production settings.
`--preview` and `--dry-run` are mutually exclusive; unknown flags are rejected.
Wrangler handles authentication and reports permission/account errors. A dry run validates
the local configuration and build, not account permissions or a live deployment.

Wrangler prints the production URL, normally `https://family-feud.<subdomain>.workers.dev`.
Preview uploads return a separate version URL; they are **public**, not private staging.
Use `npm run deploy` for the first deployment to establish the Worker, then use preview
uploads for later changes. For a custom domain, use **Workers & Pages > family-feud >
Settings > Domains & Routes** in the Cloudflare dashboard.

### CI and Cloudflare Workers Builds

Store `CLOUDFLARE_API_TOKEN` (Cloudflare's **Edit Cloudflare Workers** token template,
scoped to the target account) and `CLOUDFLARE_ACCOUNT_ID` in the CI secret store. Never
commit them or embed them in Angular code; client-side bundles are public.

```powershell
npm ci
npm run deploy
```

For Cloudflare Workers Builds, select a supported Node version, use `npm run build` as the
build command and `npm run deploy -- --skip-build` as the deploy command. Local/other CI
deployments use Wrangler's OAuth login or the API token environment variables above.

### Verify the deployed game

1. Open the printed production or version URL at `/host`, then use **Open Board Window**.
2. Load a question, show it, run a face-off, choose Play/Pass, reveal an
   answer, and check that both windows show the same points and strikes.
3. Refresh `/board` directly and confirm it reconnects to the host without a 404.
4. Check browser errors and that questions, fonts, and sounds load successfully.

Both windows must use the **same origin and browser profile on the same device**.
Do not mix production, preview, and custom-domain URLs. Cloudflare hosting does not turn
`BroadcastChannel` into multiplayer networking. The game is saved only in that browser's local
storage.

Sources:

- [Cloudflare static assets: get started](https://developers.cloudflare.com/workers/static-assets/get-started/)
- [Cloudflare SPA routing](https://developers.cloudflare.com/workers/static-assets/routing/single-page-application/)
- [Wrangler commands](https://developers.cloudflare.com/workers/wrangler/commands/)
- [Version URLs and public preview access](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/)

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
- a question is at most 160 characters and an answer at most 40 characters
- each point value must be a positive, finite number
- a question can contain at most eight answers
- duplicate questions are rejected after the first occurrence
- HTML entities are decoded
- valid answers are sorted from highest to lowest points

The import result reports accepted questions and lists each rejected question with its reason.

## Host and board responsibilities

### Host

The host changes game state and contains all controls:

- team and buzzer setup
- question library and queue
- face-off and play/pass controls
- question visibility
- answer reveals
- strikes and steals
- scoring, undo, and corrections
- rounds per game, new game, and reset
- board accessibility, connection-status, and sound settings

### Board

The board is read-only. It displays:

- round number, multiplier, and round total
- connection health (only when **Show Connection Status** is on)
- team names and scores
- question or current decision
- hidden/revealed answer slots
- face-off state and winner
- play/pass and steal messaging
- strikes
- the round result while a round is over
- a waiting card between games and the final winner or draw

If the host closes, the board retains the last state. Reopening the board requests and restores
the host's current state.

## Troubleshooting

### The board window does not open

Allow popups for `localhost`, or open `http://localhost:4200/board` manually in another window.

### The board does not connect

- Keep the host window open.
- Confirm both windows use the same origin and browser profile.
- Do not use a private window for only one side.
- Refresh or reopen the board to request the current host state.

### A buzzer key does not respond

- Confirm the host shows that the buzzers are open. They are closed after a host refresh or an
  undo; open them again.
- Keep focus on the host window, and not inside a text field.
- Verify that the two teams have different single-character keys.
- Reset the buzzers before rerunning a face-off.

### A question cannot be loaded

Finish or discard the current round first. After the last round, finish the game and start a new
one from **Setup**.

### The host says "Standby"

Another tab in this browser is the active host. Use that tab, or choose **Take over**.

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

Counts and results of the latest verified run are recorded in `.logs/latest.md`. Evidence is
written under `.artifacts/playwright/evidence/`.

## Architecture

- Angular 20 standalone components with zoneless change detection
- TypeScript and RxJS state management
- Angular Material host controls
- `GameStateService` as the host-owned source of truth
- `BroadcastChannel` synchronization through `SyncService`
- full-state snapshots rendered by the read-only board
- game state persisted to local storage; a Web Lock keeps one active host tab
- audio cues with non-blocking error handling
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
