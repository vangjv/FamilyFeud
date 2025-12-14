# Service APIs

**Feature**: Family Feud Game Application  
**Branch**: `001-family-feud-game`  
**Date**: December 14, 2025

## Overview

This document defines the public API contracts for all Angular services. Services manage game state, synchronization, validation, and business logic according to the constitution's Component-Based Architecture principle.

---

## GameStateService

**File**: `src/app/services/game-state.service.ts`

**Responsibility**: Manages the complete game state as the single source of truth

### Public API

```typescript
@Injectable({ providedIn: 'root' })
export class GameStateService {
  
  // Observables (read-only)
  readonly gameState$: Observable<GameState>;
  readonly currentPhase$: Observable<GamePhase>;
  readonly teamA$: Observable<Team>;
  readonly teamB$: Observable<Team>;
  readonly currentRound$: Observable<Round | null>;
  readonly questionQueue$: Observable<string[]>;
  
  // Initialization
  initializeGame(): void;
  resetGame(): void;
  
  // Team Management
  updateTeamName(teamId: 'A' | 'B', name: string): void;
  updateTeamScore(teamId: 'A' | 'B', score: number): void;
  updateBuzzerKey(teamId: 'A' | 'B', key: string): KeyConflictResult;
  
  // Question & Round Management
  loadQuestion(questionId: string): void;
  addToQueue(questionId: string): void;
  removeFromQueue(questionId: string): void;
  loadNextFromQueue(): boolean; // Returns false if queue empty
  
  // Face-off
  startFaceOff(): void;
  recordFaceOffWinner(winner: 'A' | 'B', timestamp: number, key: string): void;
  resetBuzzers(): void;
  recordDecision(decision: 'PLAY' | 'PASS'): void;
  
  // Gameplay
  revealAnswer(answerId: string): void;
  addStrike(): void;
  awardPoints(teamId: 'A' | 'B'): void;
  
  // Utility
  getCurrentState(): GameState;
  getSessionId(): string;
}
```

### Method Details

#### `initializeGame()`
- Creates new game session with unique ID
- Initializes teams with default names and scores
- Sets phase to SETUP
- Triggers STATE_UPDATE sync event

#### `updateTeamName(teamId, name)`
- Validates name is non-empty (max 50 chars)
- Updates team name
- Triggers TEAM_NAME_CHANGED sync event

#### `updateBuzzerKey(teamId, key)`
- Validates key is not empty
- Checks for conflict with other team
- Returns KeyConflictResult
- Updates key if no conflict
- Does NOT trigger sync event (Host-only config)

#### `loadQuestion(questionId)`
- Retrieves question from QuestionService
- Creates new Round with all answers hidden
- Sets phase to QUESTION_LOADED
- Triggers QUESTION_LOADED sync event

#### `recordFaceOffWinner(winner, timestamp, key)`
- Sets Round.faceOff with winner details
- Updates phase to DECISION
- Triggers FACE_OFF_WINNER sync event

#### `revealAnswer(answerId)`
- Marks answer as revealed in Round.answerStates
- Adds answer points to Round.roundPoints
- Triggers ANSWER_REVEALED sync event
- Throws error if answer already revealed

#### `awardPoints(teamId)`
- Adds Round.roundPoints to team's totalScore
- Updates phase to ROUND_ENDED
- Triggers POINTS_AWARDED sync event
- Clears currentRound

---

## SyncService

**File**: `src/app/services/sync.service.ts`

**Responsibility**: Manages BroadcastChannel communication between Host and Board

### Public API

```typescript
@Injectable({ providedIn: 'root' })
export class SyncService {
  
  // Observables
  readonly incomingEvents$: Observable<SyncEvent>;
  readonly connectionStatus$: Observable<ConnectionStatus>;
  
  // Initialization
  initializeHost(sessionId: string): void;
  initializeBoard(): void;
  
  // Transmission (Host only)
  sendEvent(type: SyncEventType, payload: any): void;
  sendStateUpdate(state: GameState): void;
  
  // Reception (Board only)
  requestState(): void;
  
  // Connection Management
  startHeartbeat(): void; // Host: Send every 5s
  stopHeartbeat(): void;
  getConnectionInfo(): ConnectionInfo;
  
  // Cleanup
  disconnect(): void;
}
```

### Method Details

#### `initializeHost(sessionId)`
- Creates BroadcastChannel with name 'family-feud-sync'
- Sets up event listener for STATE_REQUEST
- Starts heartbeat timer
- Logs "Host channel initialized"

#### `initializeBoard()`
- Creates BroadcastChannel with name 'family-feud-sync'
- Sets up event listener for all event types
- Emits received events to incomingEvents$ observable
- Monitors heartbeat for connection status
- Requests initial state via requestState()

#### `sendEvent(type, payload)`
- Creates SyncEvent with type, payload, timestamp, sessionId
- Validates event structure
- Serializes to JSON and posts to channel
- Logs event for debugging (development mode)
- Throws error if channel not initialized

#### `requestState()`
- Sends STATE_REQUEST event
- Sets timeout (2 seconds) for response
- Updates connectionStatus$ based on response

---

## QuestionService

**File**: `src/app/services/question.service.ts`

**Responsibility**: Manages question library, validation, and import

### Public API

```typescript
@Injectable({ providedIn: 'root' })
export class QuestionService {
  
  // Observables
  readonly allQuestions$: Observable<Question[]>;
  readonly filteredQuestions$: Observable<Question[]>;
  
  // Import & Validation
  importFromJSON(json: string): QuestionValidationResult;
  importFromFile(file: File): Promise<QuestionValidationResult>;
  
  // Query
  getQuestionById(id: string): Question | undefined;
  searchQuestions(query: string): Question[];
  
  // Filters
  setSearchFilter(query: string): void;
  clearSearchFilter(): void;
  
  // Utility
  getTotalQuestionCount(): number;
  getValidationErrors(): QuestionValidationError[];
}
```

### Method Details

#### `importFromJSON(json)`
- Parses JSON string
- Validates structure: `Record<string, [string, number][]>`
- Decodes HTML entities in question and answer text
- Generates unique IDs for questions and answers
- Sorts answers by points descending
- Returns QuestionValidationResult with valid/invalid arrays
- Emits updated allQuestions$ observable

#### `searchQuestions(query)`
- Case-insensitive substring match on questionText
- Returns matching questions
- Used by question library filter UI

---

## BuzzerService

**File**: `src/app/services/buzzer.service.ts`

**Responsibility**: Manages keyboard event capture for face-off buzzer system

### Public API

```typescript
@Injectable({ providedIn: 'root' })
export class BuzzerService {
  
  // Observables
  readonly buzzerPressed$: Observable<BuzzerEvent>;
  readonly isActive$: Observable<boolean>;
  
  // Buzzer Control
  activateBuzzers(teamAKey: string, teamBKey: string): void;
  deactivateBuzzers(): void;
  
  // Utility
  isKeyValid(key: string): boolean;
  checkKeyConflict(keyA: string, keyB: string): KeyConflictResult;
}
```

### Method Details

#### `activateBuzzers(teamAKey, teamBKey)`
- Validates keys are different
- Attaches document-level keydown listener
- Locks on first valid key press
- Emits BuzzerEvent with winner, timestamp, key
- Auto-deactivates after first press

#### `deactivateBuzzers()`
- Removes document-level keydown listener
- Resets locked state
- Emits isActive$ = false

#### `checkKeyConflict(keyA, keyB)`
- Returns KeyConflictResult
- Validates keys don't conflict with browser shortcuts
- Checks keys are not identical

**Invalid Keys**:
- F1-F12 (browser functions)
- Ctrl+*, Cmd+* (OS shortcuts)
- Alt+* (menu access)
- Tab, Enter (accessibility)

---

## ValidationService

**File**: `src/app/services/validation.service.ts`

**Responsibility**: Data validation and sanitization utilities

### Public API

```typescript
@Injectable({ providedIn: 'root' })
export class ValidationService {
  
  // Question Validation
  validateQuestion(raw: any): { valid: boolean; errors: string[] };
  validateAnswer(raw: any): { valid: boolean; errors: string[] };
  
  // HTML Entity Handling
  decodeHTMLEntities(text: string): string;
  
  // Input Validation
  validateTeamName(name: string): { valid: boolean; message?: string };
  validateBuzzerKey(key: string): { valid: boolean; message?: string };
  
  // Sync Event Validation
  validateSyncEvent(event: any): event is SyncEvent;
}
```

### Method Details

#### `validateQuestion(raw)`
- Checks structure: `{ [key: string]: [string, number][] }`
- Validates question text is non-empty
- Validates answers array has 1-8 items
- Returns validation result with detailed errors

#### `decodeHTMLEntities(text)`
- Uses DOMParser to safely decode entities
- Handles: `&#x22;`, `&amp;`, `&lt;`, `&gt;`, `&quot;`
- Returns decoded string
- Fallback: textarea element method if DOMParser unavailable

---

## BoardSettingsService

**File**: `src/app/services/board-settings.service.ts`

**Responsibility**: Manages Board display preferences (Host and Board windows)

### Public API

```typescript
@Injectable({ providedIn: 'root' })
export class BoardSettingsService {
  
  // Observables
  readonly settings$: Observable<BoardSettings>;
  readonly highContrast$: Observable<boolean>;
  readonly largeText$: Observable<boolean>;
  
  // Settings Management
  toggleHighContrast(): void;
  toggleLargeText(): void;
  setHighContrast(enabled: boolean): void;
  setLargeText(enabled: boolean): void;
  
  // Utility
  getCurrentSettings(): BoardSettings;
  resetToDefaults(): void;
}
```

### Method Details

#### `toggleHighContrast()`
- Toggles current highContrast value
- Emits updated settings$ observable
- Can be called from Host (to preview) or Board

#### `resetToDefaults()`
- Sets highContrast = false, largeText = false
- Emits updated settings$

**Note**: Settings are NOT persisted (session-only per constitution)

---

## Service Dependencies

```
GameStateService
  ├─► SyncService (to broadcast state changes)
  └─► QuestionService (to load questions)

SyncService
  └─► (no dependencies)

QuestionService
  └─► ValidationService (to validate imports)

BuzzerService
  └─► (no dependencies)

ValidationService
  └─► (no dependencies)

BoardSettingsService
  └─► (no dependencies)
```

---

## Service Injection Examples

### Host Component
```typescript
@Component({...})
export class HostDashboardComponent {
  constructor(
    private gameState: GameStateService,
    private sync: SyncService,
    private buzzer: BuzzerService
  ) {
    this.sync.initializeHost(this.gameState.getSessionId());
  }
}
```

### Board Component
```typescript
@Component({...})
export class BoardMainComponent {
  constructor(
    private gameState: GameStateService,
    private sync: SyncService
  ) {
    this.sync.initializeBoard();
    this.sync.incomingEvents$.subscribe(event => this.handleEvent(event));
  }
}
```

---

## Testing Considerations (Manual)

Since constitution removes automated testing:

1. **GameStateService**: Test state transitions in browser console
2. **SyncService**: Open Host + Board, verify events in Network/Console
3. **BuzzerService**: Test keyboard capture with various keys
4. **QuestionService**: Import sample JSON, verify validation errors
5. **ValidationService**: Test HTML entity decoding with malformed strings

---

**Document Status**: ✅ Complete  
**All Service APIs Defined**: Yes  
**Ready for Implementation**: Yes
