# Data Model: Family Feud Game

**Feature**: Family Feud Game Application  
**Branch**: `001-family-feud-game`  
**Date**: December 14, 2025

## Overview

This document defines all TypeScript interfaces, types, and enums for the Family Feud game application. All entities are designed to support dual-window synchronization with the Host as the single source of truth.

---

## Core Game Entities

### GameState

**Description**: The complete state of an active game session. This is the root entity synchronized from Host to Board.

**File**: `src/app/models/game-state.ts`

```typescript
export interface GameState {
  /** Unique identifier for this game session */
  sessionId: string;
  
  /** Current game phase */
  phase: GamePhase;
  
  /** Team A configuration and score */
  teamA: Team;
  
  /** Team B configuration and score */
  teamB: Team;
  
  /** Currently active round (null if no round loaded) */
  currentRound: Round | null;
  
  /** Queue of question IDs for upcoming rounds */
  questionQueue: string[];
  
  /** Board display settings */
  boardSettings: BoardSettings;
  
  /** Whether the question text is visible on the board (true = visible, false = hidden) */
  questionVisible: boolean;
  
  /** Unix timestamp of last state update (for sync verification) */
  lastUpdated: number;
}
```

**Validation Rules**:
- `sessionId` must be unique per game (generated on game start)
- `teamA.id` and `teamB.id` must be different
- `lastUpdated` updated on every state mutation

**State Transitions**: Managed by GameStateService; synced via SyncService

---

### Team

**Description**: Represents one of the two competing teams with configuration and scoring data.

**File**: `src/app/models/team.ts`

```typescript
export interface Team {
  /** Unique team identifier ('A' or 'B') */
  id: 'A' | 'B';
  
  /** Team name (editable at any time) */
  name: string;
  
  /** Total points accumulated across all rounds */
  totalScore: number;
  
  /** Assigned keyboard key for buzzer (single character or key name) */
  buzzerKey: string;
}
```

**Validation Rules**:
- `name` must be non-empty string (max 50 characters for UI display)
- `totalScore` must be non-negative integer
- `buzzerKey` must be valid KeyboardEvent.key value
- `buzzerKey` must not conflict between teams (enforced by UI)

**Defaults**:
```typescript
const DEFAULT_TEAM_A: Team = {
  id: 'A',
  name: 'Team A',
  totalScore: 0,
  buzzerKey: 'a'
};

const DEFAULT_TEAM_B: Team = {
  id: 'B',
  name: 'Team B',
  totalScore: 0,
  buzzerKey: 'l'
};
```

---

### Question

**Description**: A game question with multiple answer options and point values.

**File**: `src/app/models/question.ts`

```typescript
export interface Question {
  /** Unique identifier (hash or UUID) */
  id: string;
  
  /** Question text displayed to players */
  questionText: string;
  
  /** Array of possible answers with point values */
  answers: Answer[];
  
  /** Source of question (for debugging/tracking) */
  source: 'imported' | 'custom';
}
```

**Validation Rules**:
- `questionText` must be non-empty (max 500 characters)
- `answers` must contain 1-8 items
- `answers` must be sorted by point value (highest first) for Board display
- All `answers[].id` must be unique within the question

**Import Schema** (from JSON file):
```json
{
  "Question text here?": [
    ["Answer 1", 45],
    ["Answer 2", 23],
    ["Answer 3", 12]
  ]
}
```

**Transformation**:
- Question key → `questionText`
- Generate unique `id` (e.g., hash of question text)
- Transform `[string, number][]` → `Answer[]`
- Decode HTML entities in question and answer text
- Sort answers by points descending

---

### Answer

**Description**: A single answer option with associated point value.

**File**: `src/app/models/answer.ts`

```typescript
export interface Answer {
  /** Unique identifier within question */
  id: string;
  
  /** Answer text displayed when revealed */
  text: string;
  
  /** Point value awarded when this answer is revealed */
  points: number;
}
```

**Validation Rules**:
- `text` must be non-empty (max 200 characters)
- `points` must be positive integer
- `id` generated as sequential index within question (e.g., "1", "2", "3")

---

### Round

**Description**: A single question round including face-off, answer reveals, strikes, and scoring.

**File**: `src/app/models/round.ts`

```typescript
export interface Round {
  /** Associated question being played */
  question: Question;
  
  /** Current phase of this round */
  phase: RoundPhase;
  
  /** State of each answer (revealed/hidden) */
  answerStates: AnswerState[];
  
  /** Face-off result (null until face-off complete) */
  faceOff: FaceOffResult | null;
  
  /** Team decision after winning face-off (null until decided) */
  decision: 'PLAY' | 'PASS' | null;
  
  /** Team currently playing the round (null until face-off resolved) */
  playingTeam: 'A' | 'B' | null;
  
  /** Number of strikes accumulated (0-3) */
  strikeCount: number;
  
  /** Total points accumulated in this round */
  roundPoints: number;
}
```

**Validation Rules**:
- `answerStates.length` must equal `question.answers.length`
- `strikeCount` must be 0-3
- `roundPoints` must be non-negative
- `phase` transitions must follow valid sequence (SETUP → FACE_OFF → DECISION → PLAYING → ENDED)

**Round Lifecycle**:
1. **SETUP**: Round created, all answers hidden
2. **FACE_OFF**: Buzzer system active, waiting for winner
3. **DECISION**: Face-off winner chooses PLAY or PASS
4. **PLAYING**: Answers being revealed, strikes accumulating
5. **ENDED**: Round complete, points awarded to team

---

### AnswerState

**Description**: Tracks whether a specific answer has been revealed during a round.

**File**: `src/app/models/answer-state.ts`

```typescript
export interface AnswerState {
  /** Reference to answer ID from question */
  answerId: string;
  
  /** Whether this answer has been revealed */
  revealed: boolean;
  
  /** Unix timestamp when revealed (null if not revealed) */
  revealedAt: number | null;
}
```

**Validation Rules**:
- `answerId` must match an answer in `Round.question.answers`
- `revealedAt` must be set when `revealed` is true

---

### FaceOffResult

**Description**: Captures the result of a face-off buzzer competition.

**File**: `src/app/models/face-off-result.ts`

```typescript
export interface FaceOffResult {
  /** Which team pressed buzzer first */
  winner: 'A' | 'B';
  
  /** Unix timestamp of winning buzzer press (milliseconds) */
  timestamp: number;
  
  /** Key that was pressed */
  keyPressed: string;
}
```

**Validation Rules**:
- `winner` must be 'A' or 'B'
- `timestamp` must be valid Unix timestamp
- Set only after successful buzzer press during FACE_OFF phase

---

## Enumerations

### GamePhase

**Description**: High-level game state phases.

**File**: `src/app/models/game-phase.ts`

```typescript
export enum GamePhase {
  /** Initial setup: configuring teams, loading questions */
  SETUP = 'SETUP',
  
  /** Question loaded but face-off not started */
  QUESTION_LOADED = 'QUESTION_LOADED',
  
  /** Face-off in progress (buzzer system active) */
  FACE_OFF = 'FACE_OFF',
  
  /** Face-off complete, waiting for Play/Pass decision */
  DECISION = 'DECISION',
  
  /** Round in play, answers being revealed */
  PLAYING = 'PLAYING',
  
  /** Round ended, points awarded */
  ROUND_ENDED = 'ROUND_ENDED'
}
```

**Valid Transitions**:
```
SETUP → QUESTION_LOADED
QUESTION_LOADED → FACE_OFF
FACE_OFF → DECISION
DECISION → PLAYING
PLAYING → ROUND_ENDED
ROUND_ENDED → QUESTION_LOADED (next round)
```

---

### RoundPhase

**Description**: Detailed phase within a single round.

**File**: `src/app/models/round-phase.ts`

```typescript
export enum RoundPhase {
  /** Round created, not yet started */
  SETUP = 'SETUP',
  
  /** Buzzer competition active */
  FACE_OFF = 'FACE_OFF',
  
  /** Waiting for Play/Pass choice */
  DECISION = 'DECISION',
  
  /** Answers being revealed, strikes accumulating */
  PLAYING = 'PLAYING',
  
  /** Round complete */
  ENDED = 'ENDED'
}
```

---

## Synchronization Events

### SyncEvent

**Description**: Base structure for all Host → Board synchronization messages.

**File**: `src/app/models/sync-event.ts`

```typescript
export interface SyncEvent {
  /** Event type identifier */
  type: SyncEventType;
  
  /** Event payload (type-specific) */
  payload: any;
  
  /** Unix timestamp when event was created */
  timestamp: number;
  
  /** Session ID for verification */
  sessionId: string;
}
```

**Validation Rules**:
- `type` must be valid SyncEventType
- `timestamp` must be recent (within last 5 seconds for freshness check)
- `sessionId` must match Board's current session

---

### SyncEventType

**Description**: All possible synchronization event types.

**File**: `src/app/models/sync-event-type.ts`

```typescript
export enum SyncEventType {
  /** Full game state update (sent on Board connect or major change) */
  STATE_UPDATE = 'STATE_UPDATE',
  
  /** Team name changed */
  TEAM_NAME_CHANGED = 'TEAM_NAME_CHANGED',
  
  /** Team score manually updated */
  TEAM_SCORE_CHANGED = 'TEAM_SCORE_CHANGED',
  
  /** New question loaded */
  QUESTION_LOADED = 'QUESTION_LOADED',
  
  /** Face-off started */
  FACE_OFF_STARTED = 'FACE_OFF_STARTED',
  
  /** Face-off winner determined */
  FACE_OFF_WINNER = 'FACE_OFF_WINNER',
  
  /** Play/Pass decision made */
  DECISION_MADE = 'DECISION_MADE',
  
  /** Answer revealed */
  ANSWER_REVEALED = 'ANSWER_REVEALED',
  
  /** Strike added */
  STRIKE_ADDED = 'STRIKE_ADDED',
  
  /** Round points awarded to team */
  POINTS_AWARDED = 'POINTS_AWARDED',
  
  /** Board requested current state (Host should respond) */
  STATE_REQUEST = 'STATE_REQUEST',
  
  /** Heartbeat to verify connection (sent every 5s) */
  HEARTBEAT = 'HEARTBEAT'
}
```

**Event Payload Types**: Documented in `/contracts/sync-events.md`

---

## Validation & Import

### QuestionValidationResult

**Description**: Result of question import validation process.

**File**: `src/app/models/question-validation-result.ts`

```typescript
export interface QuestionValidationResult {
  /** Successfully validated questions */
  valid: Question[];
  
  /** Questions that failed validation */
  invalid: QuestionValidationError[];
  
  /** Count of HTML entities decoded */
  entitiesDecoded: number;
  
  /** Total questions processed */
  totalProcessed: number;
}
```

---

### QuestionValidationError

**Description**: Details about a question that failed validation.

**File**: `src/app/models/question-validation-error.ts`

```typescript
export interface QuestionValidationError {
  /** Question text that failed (or partial if malformed) */
  questionText: string;
  
  /** Reason for validation failure */
  reason: string;
  
  /** Original raw data that failed */
  rawData: any;
}
```

**Common Reasons**:
- "Answer array is empty"
- "Answer is not [string, number] format"
- "Points value is not a positive number"
- "Question text is empty"

---

## UI-Specific Models

### BoardSettings

**Description**: User preferences for Board display.

**File**: `src/app/models/board-settings.ts`

```typescript
export interface BoardSettings {
  /** Enable high contrast color scheme */
  highContrastMode: boolean;
  
  /** Enable large text (150% size) */
  largeTextMode: boolean;
}
```

**Defaults**:
```typescript
const DEFAULT_BOARD_SETTINGS: BoardSettings = {
  highContrastMode: false,
  largeTextMode: false
};
```

---

### ConnectionStatus

**Description**: Status of Host ↔ Board synchronization connection.

**File**: `src/app/models/connection-status.ts`

```typescript
export type ConnectionStatus = 
  | 'connected'    // Receiving heartbeats, sync working
  | 'disconnected' // No Host detected
  | 'reconnecting' // Attempting to reconnect
  | 'error';       // BroadcastChannel unavailable or error

export interface ConnectionInfo {
  status: ConnectionStatus;
  lastHeartbeat: number | null; // Unix timestamp
  latency: number | null; // Milliseconds (if measurable)
}
```

---

## Helper Types

### KeyConflictResult

**Description**: Result of checking for buzzer key conflicts.

**File**: `src/app/models/key-conflict-result.ts`

```typescript
export interface KeyConflictResult {
  /** Whether keys conflict */
  hasConflict: boolean;
  
  /** Conflicting key (null if no conflict) */
  conflictingKey: string | null;
  
  /** Warning message for UI */
  message: string | null;
}
```

---

## Model Relationships

```
GameState
├── teamA: Team
├── teamB: Team
├── currentRound: Round
│   ├── question: Question
│   │   └── answers: Answer[]
│   ├── answerStates: AnswerState[]
│   └── faceOff: FaceOffResult
└── questionQueue: string[] (Question IDs)

SyncEvent
├── payload: (varies by type)
└── sessionId → references GameState.sessionId
```

---

## Serialization Notes

All models are plain JavaScript objects (no classes) for easy JSON serialization via BroadcastChannel API.

**Serialization Strategy**:
- `JSON.stringify()` for Host → Board transmission
- `JSON.parse()` for Board reception
- Timestamps stored as Unix milliseconds (number type)
- Enums stored as string values

**Size Considerations**:
- Full GameState snapshot: ~5-10 KB typical
- Individual sync events: <1 KB each
- BroadcastChannel has no practical size limits for this use case

---

## Immutability & Updates

All state updates follow immutable patterns:

```typescript
// ❌ BAD: Direct mutation
gameState.teamA.totalScore += 100;

// ✅ GOOD: Immutable update
gameState = {
  ...gameState,
  teamA: {
    ...gameState.teamA,
    totalScore: gameState.teamA.totalScore + 100
  },
  lastUpdated: Date.now()
};
```

Services use RxJS BehaviorSubject.next() to emit new immutable state copies.

---

## Next Steps

- Define sync event payload schemas in `/contracts/sync-events.md`
- Create TypeScript interface files in `src/app/models/`
- Implement validation logic in `ValidationService`

---

**Document Status**: ✅ Complete  
**All Entities Defined**: Yes  
**Ready for Implementation**: Yes
