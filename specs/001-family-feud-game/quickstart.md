# Family Feud Game - Developer Quickstart

**Feature**: Family Feud Game Application  
**Branch**: `001-family-feud-game`  
**Date**: December 14, 2025

## Overview

This guide helps developers get started implementing the Family Feud dual-window game in Angular 19+. Read this first before diving into code.

---

## Prerequisites

- **Node.js**: 18+ (check with `node --version`)
- **npm**: 9+ (check with `npm --version`)
- **Angular CLI**: 20+ (install: `npm install -g @angular/cli`)
- **Modern Browser**: Chrome 54+, Firefox 38+, Safari 15.4+, or Edge 79+

---

## Quick Start

### 1. Install Dependencies

From project root:

```bash
npm install
```

If Angular Material and ngx-layout not yet installed:

```bash
npm install @angular/material @angular/cdk @ngbracket/ngx-layout
```

### 2. Run Development Server

```bash
npm start
# or
ng serve
```

Navigate to `http://localhost:4200/host` - the Host console will load.

### 3. Open Board Window

From Host UI, click "Open Board" or manually navigate to `http://localhost:4200/board` in a new window.

---

## Project Architecture

### Key Concepts

1. **Dual-Window Design**: Host window controls all game logic; Board window is read-only display
2. **Single Source of Truth**: All state lives in Host's `GameStateService`
3. **Real-Time Sync**: `BroadcastChannel` API syncs Host → Board instantly
4. **Component Independence**: Each component has single responsibility, communicates via services
5. **No Testing**: Per constitution v2.0.0, manual testing only

### Directory Structure

```
src/app/
├── components/
│   ├── host/          # Host-only UI (controls, panels)
│   ├── board/         # Board-only UI (display, read-only)
│   └── shared/        # Shared components (score display, etc.)
├── services/          # State management & business logic
├── models/            # TypeScript interfaces & types
└── utils/             # Helper functions & validators
```

---

## Core Services Overview

### GameStateService
- **Purpose**: Master game state container
- **Key Methods**: `initializeGame()`, `loadQuestion()`, `revealAnswer()`, `awardPoints()`
- **State**: Teams, scores, current round, phase, question queue
- **Pattern**: RxJS BehaviorSubjects for reactive state

### SyncService
- **Purpose**: Host ↔ Board communication via BroadcastChannel
- **Host Methods**: `sendEvent()`, `sendStateUpdate()`, `startHeartbeat()`
- **Board Methods**: `requestState()`, subscribe to `incomingEvents$`
- **Channel Name**: `'family-feud-sync'`

### QuestionService
- **Purpose**: Question library, validation, import
- **Key Methods**: `importFromJSON()`, `searchQuestions()`, `getQuestionById()`
- **Validation**: Ensures [string, number][] format, decodes HTML entities

### BuzzerService
- **Purpose**: Keyboard capture for face-off buzzer competition
- **Key Methods**: `activateBuzzers()`, `deactivateBuzzers()`, `checkKeyConflict()`
- **Listener**: Document-level keydown (auto-locks on first press)

---

## Implementation Order (Recommended)

### Phase 1: Foundation
1. Create models (interfaces) in `src/app/models/`
2. Implement `ValidationService` (HTML entity decoding, validation)
3. Implement `GameStateService` (state management without sync)
4. Implement basic Host route/component
5. Implement basic Board route/component

**Milestone**: Can initialize game, display teams on both windows (no sync yet)

### Phase 2: Synchronization
1. Implement `SyncService` (BroadcastChannel setup)
2. Connect GameStateService to SyncService (emit events on state changes)
3. Implement Board event listener (handle STATE_UPDATE)
4. Test: Change team name in Host → see it update on Board

**Milestone**: Basic Host → Board synchronization working

### Phase 3: Question Management
1. Implement `QuestionService` (import, validation)
2. Create Host question library UI
3. Create Host question queue UI
4. Implement `loadQuestion()` flow with QUESTION_LOADED event
5. Display question on Board

**Milestone**: Can load questions from JSON and display on Board

### Phase 4: Face-Off & Buzzer
1. Implement `BuzzerService`
2. Create Host buzzer control panel
3. Create Board face-off display
4. Implement face-off flow (START → WINNER → DECISION)
5. Test: Physical key press → detect winner → display on Board

**Milestone**: Buzzer system functional, face-off winner displayed

### Phase 5: Gameplay (Reveals & Scoring)
1. Create Host answer control panel (reveal buttons)
2. Create Board answer grid (initially hidden slots)
3. Implement `revealAnswer()` with ANSWER_REVEALED event
4. Animate answer reveals on Board
5. Implement strike tracking (STRIKE_ADDED event)
6. Implement point awarding (POINTS_AWARDED event)

**Milestone**: Full round playable from face-off to scoring

### Phase 6: Polish & Accessibility
1. Implement `BoardSettingsService` (high contrast, large text)
2. Add CSS classes for accessibility modes
3. Test responsive layout at 1080p and 4K
4. Add connection status indicator on Board
5. Implement STATE_REQUEST/reconnection logic

**Milestone**: Production-ready game with accessibility features

---

## Development Workflow

### Creating a New Component

```bash
ng generate component components/host/question-library --standalone
```

**Template Structure**:
```typescript
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-question-library',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './question-library.component.html',
  styleUrls: ['./question-library.component.scss']
})
export class QuestionLibraryComponent {
  // Component logic
}
```

### Creating a New Service

```bash
ng generate service services/game-state
```

**Template Structure**:
```typescript
import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class GameStateService {
  private stateSubject = new BehaviorSubject<GameState>(INITIAL_STATE);
  readonly gameState$ = this.stateSubject.asObservable();
  
  updateState(newState: GameState): void {
    this.stateSubject.next(newState);
  }
}
```

### Creating a Model Interface

Create file `src/app/models/team.ts`:

```typescript
export interface Team {
  id: 'A' | 'B';
  name: string;
  totalScore: number;
  buzzerKey: string;
}
```

---

## Testing Strategy (Manual)

Per constitution v2.0.0, no automated tests. Manual testing approach:

### Unit-Level Testing (Browser Console)
```javascript
// In browser console while Host window is open
const gameState = window['ng'].getComponent(document.querySelector('app-host-dashboard')).gameState;
gameState.updateTeamName('A', 'Test Team');
console.log(gameState.getCurrentState());
```

### Integration Testing (Dual-Window)
1. Open Host in main window
2. Open Board in popup
3. Perform action in Host (e.g., reveal answer)
4. Verify Board updates within 100ms
5. Check browser console for errors

### Key Test Scenarios
- ✅ Team name change syncs
- ✅ Question loads on both screens
- ✅ Buzzer detects first press correctly
- ✅ Answers reveal with animation
- ✅ Scores update correctly
- ✅ Board reconnects after refresh
- ✅ Accessibility modes work (high contrast, large text)

---

## Common Development Tasks

### Adding a New Sync Event Type

1. **Define event type** in `src/app/models/sync-event-type.ts`:
```typescript
export enum SyncEventType {
  // ...existing types
  NEW_EVENT = 'NEW_EVENT'
}
```

2. **Define payload** in `contracts/sync-events.md`

3. **Emit event** in `GameStateService`:
```typescript
private emitNewEvent(payload: any): void {
  this.syncService.sendEvent(SyncEventType.NEW_EVENT, payload);
}
```

4. **Handle event** in Board component:
```typescript
private handleSyncEvent(event: SyncEvent): void {
  switch (event.type) {
    case SyncEventType.NEW_EVENT:
      this.handleNewEvent(event.payload);
      break;
  }
}
```

### Adding HTML Entity Decoding

In `ValidationService.decodeHTMLEntities()`:

```typescript
decodeHTMLEntities(text: string): string {
  const textarea = document.createElement('textarea');
  textarea.innerHTML = text;
  return textarea.value;
}
```

### Checking for Key Conflicts

In `BuzzerService.checkKeyConflict()`:

```typescript
checkKeyConflict(keyA: string, keyB: string): KeyConflictResult {
  if (keyA === keyB) {
    return {
      hasConflict: true,
      conflictingKey: keyA,
      message: 'Both teams cannot use the same key'
    };
  }
  return { hasConflict: false, conflictingKey: null, message: null };
}
```

---

## Debugging Tips

### BroadcastChannel Not Working?
- Check browser compatibility (must be modern browser)
- Open DevTools → Application → Storage → BroadcastChannel (not all browsers show this)
- Add console logging in `SyncService.sendEvent()` and event listener

### Board Not Updating?
- Check browser console for errors
- Verify `sessionId` matches between Host and Board
- Check timestamp of events (must be recent)
- Ensure `SyncService.initializeBoard()` was called

### Buzzer Not Detecting Key Presses?
- Check if `activateBuzzers()` was called
- Verify no other element has focus (use document-level listener)
- Check key names match KeyboardEvent.key format (e.g., 'a', 'l', ' ' for space)

### Answer Not Revealing?
- Check `answerStates` array matches `question.answers.length`
- Verify `answerId` exists in question
- Ensure answer not already revealed

---

## Code Style Guidelines

### TypeScript
- Use `interface` for data structures (not `class`)
- Enable strict mode: `"strict": true` in `tsconfig.json`
- Use `readonly` for observables exposed publicly
- Prefer `const` over `let`; avoid `var`

### RxJS
- Use `BehaviorSubject` for stateful streams (provides current value)
- Use `async` pipe in templates instead of manual subscriptions
- Unsubscribe in `OnDestroy` if manual subscription required

### Angular
- Use standalone components (no NgModules)
- Inject services in constructor with `private` visibility
- Use OnPush change detection where possible for performance
- Keep components focused (single responsibility)

### CSS/SCSS
- Use BEM-like naming: `.block__element--modifier`
- Scope styles to component (default Angular behavior)
- Use CSS Grid for Board answer layout
- Use CSS classes for accessibility modes (`.high-contrast-mode`)

### Naming Conventions
- Components: kebab-case (e.g., `question-library.component.ts`)
- Services: camelCase with `.service` suffix (e.g., `game-state.service.ts`)
- Interfaces: PascalCase (e.g., `GameState`, `Team`)
- Observables: suffix with `$` (e.g., `gameState$`)

---

## Resources

### Documentation
- [Feature Spec](./spec.md) - Requirements and user stories
- [Research](./research.md) - Technical decisions and architecture
- [Data Model](./data-model.md) - All interfaces and types
- [Sync Events Contract](./contracts/sync-events.md) - Event payload schemas
- [Service APIs](./contracts/service-apis.md) - Service method signatures
- [Constitution](./../.specify/memory/constitution.md) - Project principles

### External Resources
- [Angular 19 Docs](https://angular.dev/)
- [Angular Material](https://material.angular.io/)
- [RxJS Documentation](https://rxjs.dev/)
- [BroadcastChannel API (MDN)](https://developer.mozilla.org/en-US/docs/Web/API/Broadcast_Channel_API)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)

---

## FAQ

**Q: Do I need a backend server?**  
A: No. The game runs entirely in the browser with no server-side logic.

**Q: Can I use NgRx or Akita for state management?**  
A: Not recommended. Constitution mandates simplicity; BehaviorSubjects in services are sufficient.

**Q: Should I write tests?**  
A: No. Constitution v2.0.0 explicitly states no tests for this hobby app.

**Q: Can I use Signals (Angular 19 feature)?**  
A: Optional. Research document recommends BehaviorSubjects as more mature, but Signals are acceptable.

**Q: How do I deploy this?**  
A: Run `ng build --configuration production` and host the `dist/` folder on any static web server (GitHub Pages, Netlify, etc.).

**Q: What if a user has an old browser without BroadcastChannel?**  
A: Show error message: "Browser not supported. Use Chrome 54+, Firefox 38+, Safari 15.4+, or Edge 79+."

**Q: Should questions persist across page refreshes?**  
A: No. Per constitution's Progressive Enhancement principle, persistence is deferred (P3).

---

## Next Steps

1. Review [data-model.md](./data-model.md) to understand all interfaces
2. Review [contracts/service-apis.md](./contracts/service-apis.md) for service signatures
3. Start with Phase 1 implementation (Foundation)
4. Follow implementation order outlined above
5. Test frequently with dual-window setup

---

**Document Status**: ✅ Complete  
**Ready for Development**: Yes  
**Questions?**: See constitution or feature spec
