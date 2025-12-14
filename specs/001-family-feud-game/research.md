# Research: Family Feud Game Technical Decisions

**Feature**: Family Feud Game Application  
**Branch**: `001-family-feud-game`  
**Date**: December 14, 2025

## Executive Summary

This document consolidates all technical research and decisions for implementing a dual-window Family Feud game in Angular 19+. The architecture centers on a Host-centric state management pattern with real-time synchronization to a read-only Board window using the BroadcastChannel API.

---

## 1. Window Synchronization Architecture

### Decision: BroadcastChannel API for Inter-Window Communication

**Rationale**:
- Native browser API with no external dependencies
- Designed specifically for same-origin cross-window/tab communication
- Automatic message delivery to all subscribed channels without manual window references
- Works seamlessly when popup is refreshed or reopened
- More reliable than window.postMessage for persistent connections

**Implementation Pattern**:
```typescript
// Host window (transmitter)
const channel = new BroadcastChannel('family-feud-sync');
channel.postMessage({ type: 'STATE_UPDATE', payload: gameState });

// Board window (receiver)
const channel = new BroadcastChannel('family-feud-sync');
channel.onmessage = (event) => {
  handleStateUpdate(event.data);
};
```

**Alternatives Considered**:
- **window.postMessage**: Requires maintaining window references; complex when popup refreshes
- **localStorage + polling**: Inefficient; introduces latency; not real-time
- **SharedWorker**: Overly complex for this use case; limited browser support

**Browser Support**: Chrome 54+, Firefox 38+, Edge 79+, Safari 15.4+ (all modern browsers)

---

## 2. State Management Strategy

### Decision: Angular Services with RxJS BehaviorSubjects

**Rationale**:
- BehaviorSubjects provide immediate current value to new subscribers (critical for Board reconnection)
- Observable pattern integrates seamlessly with Angular's async pipe
- Centralized services enforce single source of truth (Host window)
- Simple to test and reason about compared to state management libraries

**Core Services**:
1. **GameStateService**: Master state container (teams, scores, current round, phase)
2. **SyncService**: Handles BroadcastChannel communication
3. **BuzzerService**: Manages keyboard events and face-off state
4. **QuestionService**: Question library, validation, queue management

**State Flow**:
```
User Action → Component → Service → State Update → SyncService → BroadcastChannel → Board
```

**Alternatives Considered**:
- **NgRx/Akita**: Too heavyweight for a single-machine hobby app with clear state ownership
- **Signals (Angular 19)**: Still maturing; BehaviorSubjects are more battle-tested for this pattern
- **Direct component-to-component**: Violates constitution's component independence principle

---

## 3. Question Data Validation

### Decision: Runtime Schema Validation with Error Reporting

**Rationale**:
- Question JSON has known quality issues per spec clarifications
- Must decode HTML entities like `&x22;` (hex code for double quote)
- Host needs visibility into which questions failed import

**Validation Rules**:
1. Question key must be non-empty string
2. Answers must be array of `[string, number]` tuples
3. Points must be positive integers
4. At least 1 answer required (max 8 for practical UI limits)

**Implementation Approach**:
```typescript
interface QuestionValidationResult {
  valid: Question[];
  invalid: Array<{ question: string; reason: string }>;
  decoded: number; // count of HTML entities decoded
}

function validateAndImportQuestions(raw: Record<string, any[]>): QuestionValidationResult {
  // Validate schema, decode entities, collect errors
}
```

**HTML Entity Decoding**:
- Use browser's DOMParser or textarea trick for safe decoding
- Minimally handle `&#x22;` (quote), `&amp;`, `&lt;`, `&gt;`

**Alternatives Considered**:
- **Strict validation (reject entire file)**: Too harsh; spec requires graceful degradation
- **No validation**: Violates constitution's Data Quality principle

---

## 4. Keyboard Event Management

### Decision: Document-Level Listeners with Phase-Aware Capture

**Rationale**:
- Buzzer keys must work even when no specific element has focus
- Must be easily enabled/disabled per game phase
- Must prevent conflicts with browser shortcuts

**Implementation Pattern**:
```typescript
@Injectable()
export class BuzzerService {
  private listener?: (e: KeyboardEvent) => void;
  
  enableBuzzers(teamAKey: string, teamBKey: string) {
    this.listener = (e: KeyboardEvent) => {
      if (e.key === teamAKey) this.recordBuzzer('A');
      if (e.key === teamBKey) this.recordBuzzer('B');
    };
    document.addEventListener('keydown', this.listener);
  }
  
  disableBuzzers() {
    if (this.listener) {
      document.removeEventListener('keydown', this.listener);
    }
  }
}
```

**Conflict Prevention**:
- UI shows warning if keys conflict (e.g., both teams use 'Space')
- Disallow F-keys, Ctrl/Cmd combos to avoid browser shortcut collisions
- Host can test keys before starting game

**Alternatives Considered**:
- **Component-level listeners**: Miss events when component not focused
- **Input field capture**: Forces players to focus on specific elements

---

## 5. Component Structure

### Decision: Feature-Based Component Organization

**Rationale**:
- Clear separation between Host and Board UI
- Shared components (e.g., ScoreDisplay) used by both
- Aligns with Angular best practices and constitution

**Proposed Structure**:
```
src/app/
├── components/
│   ├── host/
│   │   ├── host-dashboard/
│   │   ├── question-library/
│   │   ├── question-queue/
│   │   ├── answer-control-panel/
│   │   ├── team-setup/
│   │   ├── score-control-panel/
│   │   └── buzzer-control-panel/
│   ├── board/
│   │   ├── board-main/
│   │   ├── question-display/
│   │   ├── answer-board/
│   │   ├── score-display/
│   │   └── strike-indicator/
│   └── shared/
│       ├── team-score/
│       └── connection-status/
├── services/
│   ├── game-state.service.ts
│   ├── sync.service.ts
│   ├── buzzer.service.ts
│   ├── question.service.ts
│   └── validation.service.ts
├── models/
│   ├── game-state.ts
│   ├── team.ts
│   ├── question.ts
│   ├── round.ts
│   └── sync-event.ts
└── utils/
    ├── html-entity-decoder.ts
    └── key-conflict-detector.ts
```

**Naming Conventions**:
- Components: kebab-case (host-dashboard.component.ts)
- Services: camelCase with .service suffix
- Models: camelCase interfaces/types
- All standalone components (no NgModules)

---

## 6. Responsive Layout Strategy

### Decision: CSS Grid with Media Queries (ngx-layout optional)

**Rationale**:
- Answer board needs dynamic grid (1-8 answers)
- CSS Grid native browser support is excellent
- ngx-layout can supplement for complex responsive scenarios but not required

**Board Layout Approach**:
```scss
.answer-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 1rem;
  
  // 1080p: 2 columns
  // 4K: 3-4 columns
  
  @media (min-width: 2560px) {
    grid-template-columns: repeat(3, 1fr);
  }
}

.large-text-mode {
  font-size: 150%; // +50% for accessibility
}

.high-contrast-mode {
  background: #000;
  color: #fff;
  // High contrast color palette
}
```

**Alternatives Considered**:
- **Flexbox only**: Harder to control multi-column layouts
- **Tailwind CSS**: Not in project dependencies; adds build complexity
- **Full ngx-layout dependency**: Overkill for straightforward responsive needs

---

## 7. Accessibility Features

### Decision: Toggle-Based Modes with CSS Classes

**Rationale**:
- Simple implementation via CSS class application
- No runtime performance overhead
- Easy to preview in Host window before displaying on Board

**Implementation**:
```typescript
// Board service
export class BoardSettingsService {
  highContrast$ = new BehaviorSubject<boolean>(false);
  largeText$ = new BehaviorSubject<boolean>(false);
}
```

```html
<!-- Board component -->
<div class="board-container"
     [class.high-contrast-mode]="(settings.highContrast$ | async)"
     [class.large-text-mode]="(settings.largeText$ | async)">
```

**Contrast Ratios**: Follow WCAG AA standards (4.5:1 for normal text, 3:1 for large text)

---

## 8. Data Persistence

### Decision: No Persistence (Session-Only)

**Rationale**:
- Spec explicitly states no logging/history needed
- Each game session is independent
- Reduces complexity and aligns with constitution's Progressive Enhancement

**Future Enhancement** (P3 - deferred):
- LocalStorage for team names / buzzer preferences across sessions
- Would require serialization/hydration logic in GameStateService

---

## 9. Testing Strategy

### Decision: No automated testing per Constitution v2.0.0

**Rationale**:
- Constitution Principle 0: "Don't write any tests. This is a game being built for fun and possibly single use."
- Manual testing during development is sufficient for hobby app
- Focus development time on features, not test infrastructure

**Manual Testing Plan**:
- Test dual-window sync by opening Host + Board in separate windows
- Verify buzzer timing with physical key presses
- Check layout responsiveness at 1080p and 4K resolutions
- Validate question import with malformed data

---

## 10. Build and Deployment

### Decision: Standard Angular CLI Build for Static Hosting

**Rationale**:
- Game is fully in-browser (no backend)
- Can be hosted on any static file server
- Angular CLI provides optimized production builds

**Deployment Targets**:
- Local file system (open index.html in browser)
- GitHub Pages
- Netlify / Vercel (zero-config)
- Any static web server

**Build Command**: `ng build --configuration production`

**Output**: `dist/family-feud/` - ready to deploy

---

## 11. Performance Considerations

### Decision: Optimize for 60fps Animations, <100ms State Sync

**Rationale**:
- Success criteria SC-003 mandates <100ms sync latency
- Answer reveals should be smooth for professional appearance
- BroadcastChannel is inherently fast (in-memory)

**Performance Strategies**:
- Use OnPush change detection where possible
- Debounce rapid state updates (if needed)
- CSS transitions for animations (GPU-accelerated)
- Avoid large object serialization in sync events (send deltas when practical)

**Monitoring**:
- Chrome DevTools Performance tab for frame rate
- Console logging for sync event timestamps (development only)

---

## 12. Error Handling

### Decision: Graceful Degradation with User-Visible Warnings

**Rationale**:
- Host must know if Board disconnects
- Question import errors must be surfaced
- Game should continue even if non-critical features fail

**Error Categories**:
1. **Critical**: BroadcastChannel unavailable (show error, offer fallback)
2. **Warning**: Question validation failures (show list, continue with valid)
3. **Info**: Board reconnected (show status indicator briefly)

**Implementation**:
```typescript
export class SyncService {
  connectionStatus$ = new BehaviorSubject<'connected' | 'disconnected'>('disconnected');
  
  // Board attempts reconnection every 2 seconds if disconnected
}
```

---

## Technology Stack Summary

| Layer | Technology | Version | Purpose |
|-------|-----------|---------|---------|
| Framework | Angular | 20.3.0 | Core UI framework |
| Language | TypeScript | 5.9.2 | Type-safe development |
| State Mgmt | RxJS | 7.8.0 | Reactive state with BehaviorSubjects |
| Sync | BroadcastChannel API | Native | Cross-window communication |
| UI (Host) | Angular Material | TBD | Host controls (buttons, inputs, lists) |
| Layout | CSS Grid + ngx-layout | Native + optional | Responsive Board layout |
| Storage | None | - | Session-only (no persistence) |
| Testing | None | - | Manual testing per constitution |

---

## Dependencies to Add

Based on spec requirements and constitution, add:

```json
{
  "dependencies": {
    "@angular/material": "^20.0.0",
    "@angular/cdk": "^20.0.0",
    "@ngbracket/ngx-layout": "^20.0.0"
  }
}
```

**Installation Command**:
```bash
npm install @angular/material @angular/cdk @ngbracket/ngx-layout
```

---

## Open Questions Resolved

1. **Q**: How to handle BroadcastChannel unavailability in older browsers?  
   **A**: Show error message; require modern browser (Safari 15.4+, Chrome 54+, Firefox 38+, Edge 79+)

2. **Q**: Should Host and Board be separate routes or separate windows?  
   **A**: Separate routes (`/host`, `/board`) - Host opens Board in popup via `window.open('/board')`

3. **Q**: How to structure sync events (full state vs deltas)?  
   **A**: Start with full state snapshots for simplicity; optimize to deltas only if performance issues arise

4. **Q**: Should question queue persist across page refreshes?  
   **A**: No - constitution mandates Progressive Enhancement; persistence is P3 (deferred)

5. **Q**: How to ensure Host and Board stay in sync if messages are lost?  
   **A**: Board requests full state on load; Host sends periodic heartbeats (every 5s) with state snapshot

---

## Next Steps (Phase 1)

1. Create `data-model.md` defining all TypeScript interfaces
2. Create `/contracts/` with sync event schemas and API documentation
3. Create `quickstart.md` for developer onboarding
4. Update agent context with technology choices
5. Update `plan.md` Technical Context section with specific file names

---

**Document Status**: ✅ Complete  
**All NEEDS CLARIFICATION resolved**: Yes  
**Ready for Phase 1**: Yes
