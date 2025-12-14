# Family Feud Game - AI Agent Instructions

## Project Overview

This is an **Angular 20+ single-page app** running a Family Feud-style game with **two synchronized windows**:
- **Host UI** (`/host`) - game control, sees answers, manages flow
- **Contestant Board** (`/board`) - popup window for display/sharing, looks like TV game board

**Critical architecture**: Host is the **single source of truth**. Board is **read-only** and receives updates via `BroadcastChannel` API (`family-feud-sync` channel).

## Development Commands

```bash
npm start              # Start dev server (http://localhost:4200)
npm run build          # Production build
npm run watch          # Build with file watching
```

**No Tests**: This is a hobby project. Do not write tests (`npm test` exists but unused).

## Core Principles (Constitution)

All work must comply with [`.specify/memory/constitution.md`](.specify/memory/constitution.md):

### 1. Component-Based Architecture
- Each component has **single responsibility**
- Shared state managed through **Angular services**
- Use `@Input`/`@Output` for parent-child; services for shared state
- Never directly access state owned by other components

### 2. Synchronization-First Design
- **Host = single source of truth** (all mutations happen here)
- **Board = read-only subscriber** (receives sync events, never mutates)
- Every state change triggers `BroadcastChannel` sync event
- Board must handle reconnection on page reload (request full state)
- All sync events defined in [`specs/001-family-feud-game/contracts/sync-events.md`](specs/001-family-feud-game/contracts/sync-events.md)

### 3. Data Quality & Validation
- Question JSON must be validated on import (malformed data exists)
- Decode HTML entities (e.g., `&x22;` → `"`)
- Answer format: exactly `[string, number]` pairs
- Skip invalid questions gracefully; show warnings to host

### 4. No Tests Required
- This is a hobby app with no formal testing requirements
- Skip test generation/maintenance

## Tech Stack

- **Angular 20+** with standalone components (no NgModules)
- **TypeScript strict mode** enabled
- **Angular Material** for Host UI components
- **@ngbracket/ngx-layout** for responsive layouts
- **RxJS observables** for reactive state management
- **Prettier** with 100-char width, single quotes (configured in `package.json`)

## Project Structure

```
src/app/
  models/           # TypeScript interfaces (GameState, Team, Round, etc.)
  services/         # State management, sync service, question service
  components/
    host/           # Host dashboard component
    board/          # Board display component
    shared/         # Shared UI components
  utils/            # Helper functions

specs/001-family-feud-game/
  spec.md           # Feature specification with user stories
  data-model.md     # All TypeScript interfaces/types (SOURCE OF TRUTH)
  tasks.md          # Implementation task list
  contracts/
    sync-events.md  # Host→Board event definitions
    service-apis.md # Service method contracts
```

## Data Model (Always Reference)

All interfaces defined in [`specs/001-family-feud-game/data-model.md`](specs/001-family-feud-game/data-model.md):

**Key entities**:
- `GameState` - root entity (sessionId, phase, teamA, teamB, currentRound, questionQueue)
- `Team` - id ('A'|'B'), name, totalScore, buzzerKey
- `Round` - question, phase, answerStates, faceOff, decision, strikes, roundPoints
- `Question` - id, questionText, answers[], source
- `GamePhase` - enum: SETUP, QUESTION_LOADED, FACEOFF, DECISION, PLAYING, ROUND_ENDED

## Routing

Defined in [`src/app/app.routes.ts`](src/app/app.routes.ts):
- `/` → redirects to `/host`
- `/host` → `HostDashboardComponent`
- `/board` → `BoardMainComponent`

## Synchronization Pattern

```typescript
// Host Service (source of truth)
private updateState(newState: GameState): void {
  this.gameState.set(newState);
  this.syncService.broadcast({
    type: 'STATE_UPDATE',
    payload: newState,
    timestamp: Date.now(),
    sessionId: newState.sessionId
  });
}

// Board Service (read-only subscriber)
constructor() {
  this.syncService.events$.subscribe(event => {
    if (event.type === 'STATE_UPDATE') {
      this.gameState.set(event.payload);
    }
  });
}
```

## Keyboard Handling

- Buzzer keys configurable per team (default: `a` for Team A, `l` for Team B)
- Must detect and prevent key conflicts
- Keyboard capture only active during face-off phase
- All shortcuts visible in UI

## Question Data Format

Source: `allQuestions.json` (top-level dict keyed by question text)

```json
{
  "Name something you'd find in a kitchen": [
    ["Refrigerator", 45],
    ["Stove", 32],
    ["Sink", 18]
  ]
}
```

**Known issues**: HTML entities (`&x22;`), malformed arrays (`["Air Bud"],3]`)

## Angular Patterns

- **Zoneless change detection**: `provideZonelessChangeDetection()` in `app.config.ts`
- **Standalone components**: No NgModules used
- **Signals**: Prefer Angular signals for reactive state
- **Lazy loading**: Components can be lazy-loaded if needed

## Feature Development Workflow

1. Read spec in `/specs/001-family-feud-game/spec.md` (5 user stories defined)
2. Reference data model in `data-model.md` for exact interface structure
3. Check sync contracts in `contracts/sync-events.md` for event types
4. Implement with constitution compliance (component-based, sync-first, validated data)
5. Verify Host/Board synchronization works

## Common Gotchas

- **Never mutate state in Board window** - it's read-only
- **Always broadcast sync events** after Host state changes
- **Validate question data** - don't assume clean input
- **Use exact interfaces** from `data-model.md` - do not improvise
- **No NgModules** - all components are standalone
- **Test in dual-window mode** - open `/board` in popup while developing

## User Stories Priority

From [`specs/001-family-feud-game/spec.md`](specs/001-family-feud-game/spec.md):

**P1 (Core MVP)**:
1. Host Setup & Configuration (team names, buzzer keys, question import)
2. Face-Off Buzzer Competition (first-press detection, winner display)
3. Answer Reveal & Scoring (reveal answers, track strikes, award points)

**P2 (Enhanced)**:
4. Question Management & Queuing (search, preview, queue system)
5. Window Sync & State Recovery (reconnection, refresh handling)

## When in Doubt

1. Check constitution: [`.specify/memory/constitution.md`](.specify/memory/constitution.md)
2. Reference data model: [`specs/001-family-feud-game/data-model.md`](specs/001-family-feud-game/data-model.md)
3. Review sync contract: [`specs/001-family-feud-game/contracts/sync-events.md`](specs/001-family-feud-game/contracts/sync-events.md)
4. Follow task list: [`specs/001-family-feud-game/tasks.md`](specs/001-family-feud-game/tasks.md)
