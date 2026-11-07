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

All P0 and P1 criteria in [PLAN.md](PLAN.md) pass. Cloudflare deployment automation is available;
Fast Money remains optional P2 work.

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
2. Confirm **Connected**, load a question, run a face-off, choose Play/Pass, reveal an
   answer, and check that both windows show the same points and strikes.
3. Refresh `/board` directly and confirm it reconnects to the host without a 404.
4. Check browser errors and that questions, fonts, and sounds load successfully.

Both windows must use the **same origin and browser profile on the same device**.
Do not mix production, preview, and custom-domain URLs. Cloudflare hosting does not turn
`BroadcastChannel` into multiplayer networking or persist the host's in-memory game.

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
