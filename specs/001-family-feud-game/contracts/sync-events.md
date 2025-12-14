# Synchronization Events Contract

**Feature**: Family Feud Game Application  
**Branch**: `001-family-feud-game`  
**Date**: December 14, 2025

## Overview

This document defines the contract for all Host → Board synchronization events transmitted via BroadcastChannel API. All events follow the base `SyncEvent` structure with type-specific payloads.

---

## Event Transmission Flow

```
┌──────────────┐                           ┌──────────────┐
│  Host Window │                           │ Board Window │
│              │                           │              │
│  ┌────────┐  │                           │  ┌────────┐  │
│  │Service │  │   BroadcastChannel        │  │Service │  │
│  │Mutation│──┼──►'family-feud-sync'────► │  │Listens │  │
│  └────────┘  │   JSON.stringify()        │  └────────┘  │
│              │                           │              │
│  Single      │                           │  Read-Only   │
│  Source      │                           │  Subscriber  │
│  of Truth    │                           │              │
└──────────────┘                           └──────────────┘
```

**Channel Name**: `family-feud-sync`  
**Direction**: Host → Board (unidirectional)  
**Format**: JSON-serialized `SyncEvent` objects

---

## Base Event Structure

All events extend this base structure:

```typescript
interface SyncEvent {
  type: SyncEventType;
  payload: any; // Type-specific
  timestamp: number; // Unix milliseconds
  sessionId: string; // Current game session ID
}
```

**Validation**:
- Board MUST verify `sessionId` matches current session
- Board SHOULD reject events older than 5 seconds
- Board MUST handle unknown event types gracefully

---

## Event Catalog

### 1. STATE_UPDATE

**Purpose**: Full game state synchronization (sent on Board connection or major changes)

**Payload**:
```typescript
{
  type: 'STATE_UPDATE',
  payload: GameState,
  timestamp: 1702512345678,
  sessionId: 'abc-123-def'
}
```

**GameState Payload**:
```typescript
{
  sessionId: string;
  phase: GamePhase;
  teamA: Team;
  teamB: Team;
  currentRound: Round | null;
  questionQueue: string[];
  lastUpdated: number;
}
```

**When Sent**:
- Board sends STATE_REQUEST on load/reconnect
- Host responds immediately with full state
- Host MAY send proactively on major phase changes

**Board Action**:
- Replace entire local state with payload
- Update UI to reflect all changes
- Reset any pending animations

---

### 2. TEAM_NAME_CHANGED

**Purpose**: One team's name was updated

**Payload**:
```typescript
{
  type: 'TEAM_NAME_CHANGED',
  payload: {
    teamId: 'A' | 'B',
    newName: string
  },
  timestamp: 1702512345678,
  sessionId: 'abc-123-def'
}
```

**When Sent**: Host edits team name in setup or during game

**Board Action**:
- Update team name display for specified team
- No animation required (instant update)

---

### 3. TEAM_SCORE_CHANGED

**Purpose**: Team score was manually overridden by Host

**Payload**:
```typescript
{
  type: 'TEAM_SCORE_CHANGED',
  payload: {
    teamId: 'A' | 'B',
    newScore: number,
    previousScore: number
  },
  timestamp: 1702512345678,
  sessionId: 'abc-123-def'
}
```

**When Sent**: Host manually corrects a team's total score

**Board Action**:
- Update team score display
- Optionally animate score change (count-up effect)

---

### 4. QUESTION_LOADED

**Purpose**: New question loaded and displayed

**Payload**:
```typescript
{
  type: 'QUESTION_LOADED',
  payload: {
    question: Question, // Full question with answers
    phase: GamePhase // Expected to be QUESTION_LOADED
  },
  timestamp: 1702512345678,
  sessionId: 'abc-123-def'
}
```

**When Sent**: Host loads next question from queue or library

**Board Action**:
- Display question text
- Initialize answer slots (all hidden)
- Reset strikes to 0
- Reset round points to 0
- Clear previous round data

---

### 5. FACE_OFF_STARTED

**Purpose**: Face-off buzzer competition has begun

**Payload**:
```typescript
{
  type: 'FACE_OFF_STARTED',
  payload: {
    questionText: string
  },
  timestamp: 1702512345678,
  sessionId: 'abc-123-def'
}
```

**When Sent**: Host clicks "Start Face-off"

**Board Action**:
- Display "Face-off!" or similar indicator
- Optionally play animation or sound cue (future enhancement)
- Question text remains visible

---

### 6. FACE_OFF_WINNER

**Purpose**: A team won the face-off

**Payload**:
```typescript
{
  type: 'FACE_OFF_WINNER',
  payload: {
    winner: 'A' | 'B',
    timestamp: number, // When buzzer was pressed
    keyPressed: string
  },
  timestamp: 1702512345678,
  sessionId: 'abc-123-def'
}
```

**When Sent**: First buzzer press detected during face-off

**Board Action**:
- Highlight winning team prominently
- Display "Team [Name] buzzed in!"
- Optionally display reaction time (ms)

---

### 7. DECISION_MADE

**Purpose**: Face-off winner chose PLAY or PASS

**Payload**:
```typescript
{
  type: 'DECISION_MADE',
  payload: {
    decision: 'PLAY' | 'PASS',
    playingTeam: 'A' | 'B'
  },
  timestamp: 1702512345678,
  sessionId: 'abc-123-def'
}
```

**When Sent**: Host records team's Play/Pass choice

**Board Action**:
- Display "[Team Name] chose to PLAY!" or "PASS"
- Highlight playing team
- Optionally animate transition to PLAYING phase

---

### 8. ANSWER_REVEALED

**Purpose**: Host revealed a specific answer

**Payload**:
```typescript
{
  type: 'ANSWER_REVEALED',
  payload: {
    answerId: string,
    answerText: string,
    points: number,
    answerIndex: number, // Position in sorted list (0-based)
    newRoundPoints: number // Updated round total
  },
  timestamp: 1702512345678,
  sessionId: 'abc-123-def'
}
```

**When Sent**: Host clicks to reveal an answer

**Board Action**:
- Flip/reveal answer slot at `answerIndex`
- Display answer text and point value
- Animate reveal (flip card, slide in, etc.)
- Update round points display
- Play reveal sound (future enhancement)

**Animation Timing**: ~500ms recommended

---

### 9. STRIKE_ADDED

**Purpose**: A strike was added to current round

**Payload**:
```typescript
{
  type: 'STRIKE_ADDED',
  payload: {
    strikeCount: number, // New total (1-3)
    maxStrikes: 3
  },
  timestamp: 1702512345678,
  sessionId: 'abc-123-def'
}
```

**When Sent**: Host adds a strike (wrong answer)

**Board Action**:
- Update strike indicator (e.g., show X's or icons)
- Animate strike appearance (flash, sound, shake)
- If `strikeCount === 3`, display "3 Strikes!" prominently

---

### 10. POINTS_AWARDED

**Purpose**: Round points awarded to a team

**Payload**:
```typescript
{
  type: 'POINTS_AWARDED',
  payload: {
    teamId: 'A' | 'B',
    pointsAwarded: number,
    newTeamScore: number
  },
  timestamp: 1702512345678,
  sessionId: 'abc-123-def'
}
```

**When Sent**: Host awards round points to winning team

**Board Action**:
- Animate points transferring from round total to team score
- Update team score display
- Celebrate with animation (confetti, etc. - future enhancement)
- Clear round points display

**Animation Timing**: ~1-2 seconds for score count-up

---

### 11. STATE_REQUEST

**Purpose**: Board requests current state (sent by Board, received by Host)

**Payload**:
```typescript
{
  type: 'STATE_REQUEST',
  payload: {
    reason: 'LOAD' | 'RECONNECT' | 'REFRESH'
  },
  timestamp: 1702512345678,
  sessionId: string | null // null if Board doesn't know session yet
}
```

**When Sent**: 
- Board loads for first time
- Board detects disconnection and reconnects
- User refreshes Board window

**Host Action**:
- Respond with STATE_UPDATE event containing full GameState
- Log reconnection event (optional)

**Board Behavior**:
- Send STATE_REQUEST immediately on page load
- Wait up to 2 seconds for STATE_UPDATE response
- If no response, display "Host not detected" error

---

### 12. HEARTBEAT

**Purpose**: Periodic keep-alive to verify connection health

**Payload**:
```typescript
{
  type: 'HEARTBEAT',
  payload: {
    serverTime: number // Host's current timestamp
  },
  timestamp: 1702512345678,
  sessionId: 'abc-123-def'
}
```

**When Sent**: Host sends every 5 seconds while game is active

**Board Action**:
- Update `lastHeartbeat` timestamp
- Calculate latency: `Date.now() - payload.serverTime`
- If no heartbeat received for 10 seconds, mark connection as 'disconnected'
- Update connection status indicator

**Purpose**: Allows Board to detect silent failures without waiting for next game action

---

## Error Handling

### Malformed Events

Board MUST handle:
- Missing required fields → Log error, ignore event
- Unknown event type → Log warning, ignore event
- Invalid session ID → Log warning, ignore event
- Timestamp too old (>5s) → Log warning, ignore event

### Missing Events

If Board detects gap (e.g., jump from 2 strikes to round end without seeing 3rd strike):
- Board SHOULD request fresh STATE_UPDATE
- Do NOT attempt to extrapolate missing state

### Channel Unavailability

If `BroadcastChannel` API not supported:
```typescript
if (!('BroadcastChannel' in window)) {
  // Display error: "Browser not supported. Use Chrome 54+, Firefox 38+, Safari 15.4+, or Edge 79+"
}
```

---

## Performance Considerations

**Event Frequency**:
- Most events: On-demand (user action)
- HEARTBEAT: Every 5 seconds
- STATE_UPDATE: On reconnect only

**Typical Event Sizes**:
- Small events (STRIKE_ADDED, etc.): ~200 bytes
- STATE_UPDATE: ~5-10 KB
- ANSWER_REVEALED: ~300 bytes

**Network Impact**: Zero (all communication is local in-browser)

**Latency Target**: <50ms from Host action to Board UI update

---

## Event Sequencing Examples

### Typical Round Flow

```
1. Host loads question
   → QUESTION_LOADED

2. Host starts face-off
   → FACE_OFF_STARTED

3. Team A buzzes first
   → FACE_OFF_WINNER { winner: 'A' }

4. Team A chooses to play
   → DECISION_MADE { decision: 'PLAY', playingTeam: 'A' }

5. Host reveals answer #1
   → ANSWER_REVEALED { answerId: '1', points: 45, ... }

6. Host reveals answer #2
   → ANSWER_REVEALED { answerId: '2', points: 23, ... }

7. Host adds strike (wrong guess)
   → STRIKE_ADDED { strikeCount: 1 }

8. Host reveals answer #3
   → ANSWER_REVEALED { answerId: '3', points: 12, ... }

9. Host awards points to Team A
   → POINTS_AWARDED { teamId: 'A', pointsAwarded: 80, newTeamScore: 80 }
```

### Board Reconnection Flow

```
1. Board detects no recent heartbeat
   → Connection status: 'disconnected'

2. Board attempts reconnect
   → Send STATE_REQUEST { reason: 'RECONNECT' }

3. Host responds
   → STATE_UPDATE { ...full game state }

4. Board updates UI
   → Connection status: 'connected'

5. Normal event flow resumes
```

---

## Validation Schema

TypeScript interfaces provide compile-time validation. Runtime validation:

```typescript
function validateSyncEvent(event: any): event is SyncEvent {
  return (
    typeof event === 'object' &&
    typeof event.type === 'string' &&
    typeof event.timestamp === 'number' &&
    typeof event.sessionId === 'string' &&
    event.payload !== undefined
  );
}
```

Additional payload validation per event type in `SyncService`.

---

## Testing Scenarios

1. **Rapid Event Sequence**: Host reveals 5 answers in 2 seconds → Board displays all correctly
2. **Late Board Join**: Board opens mid-round → Receives STATE_UPDATE with correct state
3. **Network Simulation**: Artificial delay (setTimeout) → Verify order preservation
4. **Session Mismatch**: Board has old sessionId → Ignores events until STATE_UPDATE
5. **Heartbeat Timeout**: Host stops sending heartbeats → Board detects within 10s

---

## Future Enhancements (Deferred)

- **Event acknowledgment**: Board confirms receipt (enables retry logic)
- **Event compression**: Batch multiple small events into single message
- **Offline queue**: Host queues events if no Board connected
- **Event replay**: Board can request event history for debugging

---

**Document Status**: ✅ Complete  
**All Event Types Defined**: Yes  
**Ready for Implementation**: Yes
