---
description: "Task list for Family Feud Game implementation"
---

# Tasks: Family Feud Game Application

**Input**: Design documents from `/specs/001-family-feud-game/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/

**Tests**: This project does NOT require tests. Test tasks are omitted from this task list.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `- [ ] [ID] [P?] [Story?] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (e.g., US1, US2, US3)
- Include exact file paths in descriptions

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and basic structure

- [X] T001 Create project directory structure per plan.md: src/app/components/{host,board,shared}, src/app/services, src/app/models, src/app/utils
- [X] T002 Verify Angular 19+ and dependencies installed: @angular/material, @angular/cdk, @ngbracket/ngx-layout, rxjs
- [X] T003 Configure TypeScript strict mode in tsconfig.json
- [X] T004 [P] Create routing configuration in src/app/app.routes.ts with /host and /board routes

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure that MUST be complete before ANY user story can be implemented

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T005 [P] Create all model interfaces in src/app/models/game-state.ts (GameState interface per data-model.md)
- [X] T006 [P] Create Team interface in src/app/models/team.ts with id, name, totalScore, buzzerKey properties
- [X] T007 [P] Create Question interface in src/app/models/question.ts with id, questionText, answers, source properties
- [X] T008 [P] Create Answer interface in src/app/models/answer.ts with id, text, points properties
- [X] T009 [P] Create Round interface in src/app/models/round.ts with question, phase, answerStates, faceOff, decision, playingTeam, strikes, roundPoints properties
- [X] T010 [P] Create AnswerState interface in src/app/models/answer-state.ts with answerId, revealed properties
- [X] T011 [P] Create FaceOffResult interface in src/app/models/face-off-result.ts with winner, timestamp, keyPressed properties
- [X] T012 [P] Create GamePhase enum in src/app/models/game-phase.ts (SETUP, QUESTION_LOADED, FACEOFF, DECISION, PLAYING, ROUND_ENDED)
- [X] T013 [P] Create RoundPhase enum in src/app/models/round-phase.ts (SETUP, FACEOFF, DECISION, PLAYING, ENDED)
- [X] T014 [P] Create SyncEvent interface in src/app/models/sync-event.ts with type, payload, timestamp, sessionId properties
- [X] T015 [P] Create SyncEventType enum in src/app/models/sync-event-type.ts (STATE_UPDATE, TEAM_NAME_CHANGED, QUESTION_LOADED, etc. per sync-events.md)
- [X] T016 [P] Create QuestionValidationResult interface in src/app/models/question-validation-result.ts
- [X] T017 [P] Create QuestionValidationError interface in src/app/models/question-validation-error.ts
- [X] T018 [P] Create BoardSettings interface in src/app/models/board-settings.ts with highContrast, largeText properties
- [X] T019 [P] Create ConnectionStatus interface in src/app/models/connection-status.ts with connected, lastHeartbeat properties
- [X] T020 [P] Create KeyConflictResult interface in src/app/models/key-conflict-result.ts with hasConflict, reason properties
- [X] T021 [P] Create BuzzerEvent interface in src/app/models/buzzer-event.ts with teamId, timestamp, keyPressed properties
- [X] T022 Create ValidationService in src/app/services/validation.service.ts with validateQuestion, validateAnswer, decodeHTMLEntities methods
- [X] T023 Implement decodeHTMLEntities method in ValidationService using DOMParser to decode &#x22;, &amp;, &lt;, &gt;
- [X] T024 Implement validateQuestion method in ValidationService to check for [string, number][] format per research.md
- [X] T025 Implement validateAnswer method in ValidationService to check answer text non-empty and points positive
- [X] T026 Create html-entity-decoder utility function in src/app/utils/html-entity-decoder.ts as helper for ValidationService
- [X] T027 Create key-conflict-detector utility function in src/app/utils/key-conflict-detector.ts to detect F1-F12, Ctrl/Cmd/Alt combos

**Checkpoint**: Foundation ready - user story implementation can now begin in parallel

---

## Phase 3: User Story 1 - Host Setup and Game Configuration (Priority: P1) 🎯 MVP

**Goal**: Host can configure a new game session by setting team names, customizing buzzer controls, and loading questions from a question bank before starting any gameplay.

**Independent Test**: Launch application, enter team names, configure buzzer keys, load questions, verify all setup data displays correctly. Delivers immediate value by allowing hosts to prepare for a game session.

### Implementation for User Story 1

- [X] T028 [P] [US1] Create GameStateService in src/app/services/game-state.service.ts with BehaviorSubjects for gameState$, currentPhase$, teamA$, teamB$, currentRound$, questionQueue$
- [X] T029 [P] [US1] Create SyncService in src/app/services/sync.service.ts with BroadcastChannel setup and incomingEvents$, connectionStatus$ observables
- [X] T030 [US1] Implement GameStateService.initializeGame() method to create new session with unique ID, default teams, and set phase to SETUP
- [X] T031 [US1] Implement GameStateService.updateTeamName(teamId, name) method with validation (non-empty, max 50 chars)
- [X] T032 [US1] Implement GameStateService.updateBuzzerKey(teamId, key) method with conflict detection via KeyConflictResult
- [X] T033 [US1] Implement GameStateService.getCurrentState() and getSessionId() utility methods
- [X] T034 [US1] Implement SyncService.initializeHost(sessionId) to create BroadcastChannel 'family-feud-sync', set up STATE_REQUEST listener
- [X] T035 [US1] Implement SyncService.initializeBoard() to create BroadcastChannel, listen for all events, emit to incomingEvents$, request initial state
- [X] T036 [US1] Implement SyncService.sendEvent(type, payload) to create SyncEvent and post to channel
- [X] T037 [US1] Implement SyncService.sendStateUpdate(state) to send STATE_UPDATE event with full GameState
- [X] T038 [P] [US1] Create QuestionService in src/app/services/question.service.ts with allQuestions$, filteredQuestions$ BehaviorSubjects
- [X] T039 [US1] Implement QuestionService.importFromJSON(json) method with validation, HTML entity decoding, answer sorting by points descending
- [X] T040 [US1] Implement QuestionService.importFromFile(file) async method to read File object and call importFromJSON
- [X] T041 [US1] Implement QuestionService.getQuestionById(id) and getTotalQuestionCount() methods
- [X] T042 [P] [US1] Create HostDashboardComponent in src/app/components/host/host-dashboard with layout for all host controls
- [X] T043 [P] [US1] Create TeamSetupComponent in src/app/components/host/team-setup with inputs for team names and buzzer key configuration
- [X] T044 [US1] Implement TeamSetupComponent two-way binding to GameStateService.updateTeamName and updateBuzzerKey methods
- [X] T045 [US1] Implement TeamSetupComponent conflict detection display using key-conflict-detector utility
- [X] T046 [P] [US1] Create QuestionLibraryComponent in src/app/components/host/question-library with question list display
- [X] T047 [US1] Implement QuestionLibraryComponent file upload handler calling QuestionService.importFromFile
- [X] T048 [US1] Implement QuestionLibraryComponent display of import warnings for malformed questions from QuestionValidationResult
- [X] T049 [P] [US1] Create BoardMainComponent in src/app/components/board/board-main as container for all board display components
- [X] T050 [US1] Implement BoardMainComponent subscription to SyncService.incomingEvents$ to handle STATE_UPDATE events
- [X] T051 [US1] Connect BoardMainComponent to display team names from synced state
- [X] T052 [P] [US1] Create TeamScoreComponent in src/app/components/shared/team-score to display team name and score (used by both Host and Board)
- [X] T053 [US1] Implement HostDashboardComponent "Open Board" button to open /board route in popup window using window.open('/board', 'board', 'width=1920,height=1080,toolbar=no,menubar=no,location=no,status=no')
- [X] T054 [US1] Wire GameStateService state mutations to trigger SyncService.sendEvent for TEAM_NAME_CHANGED events
- [ ] T055 [US1] Test full setup flow: initialize game, set team names, configure keys, load questions, verify sync to Board popup

**Checkpoint**: At this point, User Story 1 should be fully functional and testable independently. Host can configure game, Board displays synced team names.

---

## Phase 4: User Story 2 - Face-Off Buzzer Competition (Priority: P1) 🎯 MVP

**Goal**: Teams compete to answer first by pressing their assigned buzzer keys, and the host controls when the buzzer window opens and which team won the face-off.

**Independent Test**: Complete setup, start a face-off round, have team members press buzzer keys, verify the first press is detected correctly, display the winner on both screens, and allow the host to reset for retries.

### Implementation for User Story 2

- [X] T056 [P] [US2] Create BuzzerService in src/app/services/buzzer.service.ts with buzzerPressed$ observable and isActive$ state
- [X] T057 [US2] Implement BuzzerService.activateBuzzers(teamAKey, teamBKey) to attach document-level keydown listener
- [X] T058 [US2] Implement BuzzerService keydown handler to detect first valid key press, emit BuzzerEvent with timestamp, auto-lock and deactivate
- [X] T059 [US2] Implement BuzzerService.deactivateBuzzers() to remove keydown listener and reset locked state
- [X] T060 [US2] Implement BuzzerService.isKeyValid(key) to reject F1-F12, Ctrl/Cmd/Alt combos per research.md
- [X] T061 [US2] Implement BuzzerService.checkKeyConflict(keyA, keyB) to return KeyConflictResult
- [X] T062 [US2] Implement GameStateService.loadQuestion(questionId) to retrieve question from QuestionService, create new Round with hidden answers, set phase to QUESTION_LOADED
- [X] T063 [US2] Implement GameStateService.startFaceOff() to set round phase to FACEOFF and trigger FACE_OFF_STARTED sync event
- [X] T064 [US2] Implement GameStateService.recordFaceOffWinner(winner, timestamp, key) to set Round.faceOff, update phase to DECISION, trigger FACE_OFF_WINNER sync event
- [X] T065 [US2] Implement GameStateService.resetBuzzers() to clear Round.faceOff and reset phase back to FACEOFF
- [X] T066 [US2] Implement GameStateService.recordDecision(decision) to set Round.decision and playingTeam, update phase to PLAYING, trigger DECISION_MADE sync event
- [X] T067 [P] [US2] Create BuzzerControlPanelComponent in src/app/components/host/buzzer-control-panel with "Start Face-off", "Reset Buzzers" buttons and winner display
- [X] T068 [US2] Wire BuzzerControlPanelComponent "Start Face-off" button to call GameStateService.startFaceOff() and BuzzerService.activateBuzzers()
- [X] T069 [US2] Wire BuzzerControlPanelComponent to subscribe to BuzzerService.buzzerPressed$ and call GameStateService.recordFaceOffWinner()
- [X] T070 [US2] Implement BuzzerControlPanelComponent "Reset Buzzers" button to call GameStateService.resetBuzzers() and reactivate buzzers
- [X] T071 [US2] Add BuzzerControlPanelComponent buttons for "Play" and "Pass" to call GameStateService.recordDecision()
- [X] T072 [P] [US2] Create QuestionDisplayComponent in src/app/components/board/question-display to show question text when round loaded
- [X] T073 [US2] Wire QuestionDisplayComponent to display question text from Board's synced currentRound state
- [X] T074 [US2] Implement QuestionDisplayComponent to show "Face-off!" indicator when FACE_OFF_STARTED event received
- [X] T075 [US2] Implement QuestionDisplayComponent to highlight winning team when FACE_OFF_WINNER event received
- [X] T076 [US2] Implement QuestionDisplayComponent to display Play/Pass decision prominently when DECISION_MADE event received
- [X] T077 [US2] Update BoardMainComponent event handler to process QUESTION_LOADED, FACE_OFF_STARTED, FACE_OFF_WINNER, DECISION_MADE events
- [X] T078 [US2] Wire GameStateService question loading to trigger SyncService.sendEvent for QUESTION_LOADED sync event
- [ ] T079 [US2] Test full face-off flow: load question, start face-off, press buzzer keys, verify first press wins, display on both screens, reset and retry

**Checkpoint**: At this point, User Stories 1 AND 2 should both work independently. Face-off competition is fully functional.

---

## Phase 5: User Story 3 - Answer Reveal and Scoring (Priority: P1) 🎯 MVP

**Goal**: The host reveals correct answers one at a time from the answer board, awards points, tracks strikes, and assigns round points to winning teams while both screens stay synchronized.

**Independent Test**: Start a round, have the host reveal multiple answers from the list, verify each reveal displays correctly on the contestant board with points, track strikes up to 3, and award round points to a team with scores updating on both screens.

### Implementation for User Story 3

- [X] T080 [US3] Implement GameStateService.revealAnswer(answerId) to mark answer as revealed in Round.answerStates, add points to roundPoints, trigger ANSWER_REVEALED sync event
- [X] T081 [US3] Add validation to GameStateService.revealAnswer to throw error if answer already revealed
- [X] T082 [US3] Implement GameStateService.addStrike() to increment Round.strikes (max 3), trigger STRIKE_ADDED sync event
- [X] T083 [US3] Implement GameStateService.awardPoints(teamId) to add roundPoints to team's totalScore, update phase to ROUND_ENDED, trigger POINTS_AWARDED sync event, clear currentRound
- [X] T084 [US3] Implement GameStateService.updateTeamScore(teamId, score) for manual score override, trigger TEAM_SCORE_CHANGED sync event
- [X] T085 [P] [US3] Create AnswerControlPanelComponent in src/app/components/host/answer-control-panel with list of unrevealed answers and reveal buttons
- [X] T086 [US3] Wire AnswerControlPanelComponent to display answers from GameStateService.currentRound$ with revealed state
- [X] T087 [US3] Implement AnswerControlPanelComponent reveal button click handler to call GameStateService.revealAnswer(answerId)
- [X] T088 [US3] Implement AnswerControlPanelComponent to disable reveal buttons for already revealed answers
- [X] T089 [US3] Add AnswerControlPanelComponent display of current roundPoints accumulator
- [X] T090 [P] [US3] Create ScoreControlPanelComponent in src/app/components/host/score-control-panel with strike buttons and point award buttons
- [X] T091 [US3] Wire ScoreControlPanelComponent "Add Strike" button to call GameStateService.addStrike() with max 3 strikes enforcement (disable button when strikes = 3)
- [X] T092 [US3] Wire ScoreControlPanelComponent "Award to Team A" and "Award to Team B" buttons to call GameStateService.awardPoints(teamId)
- [X] T093 [US3] Add ScoreControlPanelComponent manual score override inputs for both teams calling GameStateService.updateTeamScore()
- [X] T094 [P] [US3] Create AnswerBoardComponent in src/app/components/board/answer-board with grid layout for answer slots
- [X] T095 [US3] Implement AnswerBoardComponent to display N answer slots based on question answers count, initially all hidden
- [X] T096 [US3] Sort AnswerBoardComponent display by point value in descending order (highest points first) per data-model.md
- [X] T097 [US3] Implement AnswerBoardComponent ANSWER_REVEALED event handler to flip/reveal answer slot with animation (~500ms)
- [X] T098 [US3] Implement AnswerBoardComponent to display answer text and point value when revealed
- [X] T099 [US3] Add AnswerBoardComponent CSS Grid responsive layout for 1080p and 4K displays handling 1-8 answers
- [X] T100 [P] [US3] Create StrikeIndicatorComponent in src/app/components/board/strike-indicator to display 0-3 strikes
- [X] T101 [US3] Implement StrikeIndicatorComponent STRIKE_ADDED event handler to update strike count display
- [X] T102 [US3] Add StrikeIndicatorComponent visual indicator (e.g., 3 X symbols that fill in)
- [X] T103 [P] [US3] Create ScoreDisplayComponent in src/app/components/board/score-display to show both team scores and round points
- [X] T104 [US3] Wire ScoreDisplayComponent to display team totalScore from synced gameState
- [X] T105 [US3] Wire ScoreDisplayComponent to display current roundPoints from synced currentRound
- [X] T106 [US3] Implement ScoreDisplayComponent count-up animation when POINTS_AWARDED event received
- [X] T107 [US3] Update BoardMainComponent event handler to process ANSWER_REVEALED, STRIKE_ADDED, POINTS_AWARDED, TEAM_SCORE_CHANGED events
- [X] T108 [US3] Add BoardMainComponent logic to update local Board state when round ends (clear answers, reset strikes)
- [ ] T109 [US3] Test full gameplay flow: load question, face-off, reveal multiple answers, add strikes, award points, verify scores sync, test manual override

**Checkpoint**: At this point, all core gameplay (User Stories 1, 2, 3) is complete and functional. A full game round can be played from setup to scoring.

---

## Phase 6: User Story 4 - Question Management and Queuing (Priority: P2)

**Goal**: The host browses the question library, searches for specific questions, previews answers with point values, and builds a game queue for organized gameplay flow.

**Independent Test**: Open the question library, use search to filter questions, preview answer details, add multiple questions to a queue, and start questions from the queue in sequence.

### Implementation for User Story 4

- [X] T110 [US4] Implement QuestionService.searchQuestions(query) method with case-insensitive substring match on questionText
- [X] T111 [US4] Implement QuestionService.setSearchFilter(query) to update filteredQuestions$ observable
- [X] T112 [US4] Implement QuestionService.clearSearchFilter() to reset filteredQuestions$ to all questions
- [X] T113 [US4] Implement GameStateService.addToQueue(questionId) to append question ID to questionQueue array
- [X] T114 [US4] Implement GameStateService.removeFromQueue(questionId) to remove question ID from questionQueue array
- [X] T115 [US4] Implement GameStateService.loadNextFromQueue() to pop first queue item, call loadQuestion(id), return false if queue empty
- [X] T116 [US4] Add QuestionLibraryComponent search input field with two-way binding to QuestionService.setSearchFilter()
- [X] T117 [US4] Wire QuestionLibraryComponent to display filteredQuestions$ observable in scrollable list
- [X] T118 [US4] Add QuestionLibraryComponent "Add to Queue" button for each question calling GameStateService.addToQueue()
- [X] T119 [US4] Implement QuestionLibraryComponent preview modal/panel to display full question with all answers and point values (Host-only, not synced to Board)
- [X] T120 [US4] Add QuestionLibraryComponent "Load Question" button to directly load question via GameStateService.loadQuestion() bypassing queue
- [X] T121 [P] [US4] Create QuestionQueueComponent in src/app/components/host/question-queue to display ordered list of queued questions
- [X] T122 [US4] Wire QuestionQueueComponent to display questionQueue$ from GameStateService with question text for each ID
- [X] T123 [US4] Add QuestionQueueComponent "Remove" button for each queued question calling GameStateService.removeFromQueue()
- [X] T124 [US4] Add QuestionQueueComponent "Next Question" button calling GameStateService.loadNextFromQueue()
- [X] T125 [US4] Implement QuestionQueueComponent visual indicator showing which question is currently loaded
- [X] T126 [US4] Verify direct question selection does not affect queue per spec clarifications (queue order and contents remain unchanged after direct load)
- [X] T127 [US4] Test search filtering with various substrings
- [X] T128 [US4] Test queue management: add multiple questions, remove from middle, load in sequence

**Checkpoint**: Question management system complete. Host can efficiently browse, search, queue, and load questions.

---

## Phase 7: User Story 5 - Window Synchronization and State Recovery (Priority: P2)

**Goal**: The contestant popup window maintains real-time synchronization with the host window, and recovers current game state if the popup is refreshed or accidentally closed and reopened.

**Independent Test**: Start a game with both windows open, perform various game actions, close and reopen the popup, verify it re-syncs to current state, and refresh the popup to confirm state recovery works correctly.

### Implementation for User Story 5

- [X] T129 [US5] Implement SyncService.requestState() to send STATE_REQUEST event to Host
- [X] T130 [US5] Implement SyncService Host-side STATE_REQUEST handler to respond with sendStateUpdate(gameState) containing full current state
- [X] T131 [US5] Implement SyncService.startHeartbeat() on Host to send heartbeat event every 5 seconds
- [X] T132 [US5] Implement SyncService.stopHeartbeat() to clear heartbeat interval
- [X] T133 [US5] Implement SyncService Board-side heartbeat monitoring to update connectionStatus$ based on last heartbeat timestamp
- [X] T134 [US5] Call SyncService.requestState() automatically when BoardMainComponent initializes
- [X] T135 [US5] Implement BoardMainComponent STATE_UPDATE event handler to replace entire local state with received payload
- [X] T136 [US5] Add BoardMainComponent logic to reset any in-progress animations when STATE_UPDATE received
- [X] T137 [P] [US5] Create ConnectionStatusComponent in src/app/components/shared/connection-status to display connection indicator
- [X] T138 [US5] Wire ConnectionStatusComponent to SyncService.connectionStatus$ observable
- [X] T139 [US5] Display ConnectionStatusComponent on Board showing "Connected" or "Disconnected" with last heartbeat time
- [X] T140 [US5] Add ConnectionStatusComponent error message when Host window closed: "Host window required"
- [X] T141 [US5] Implement BoardMainComponent detection of Host window closure via missed heartbeats (>10s)
- [X] T142 [US5] Test real-time sync latency: perform Host action, measure time until Board updates (<100ms per success criteria)
- [X] T143 [US5] Test popup close/reopen: close Board popup mid-game, reopen, verify state recovery via STATE_REQUEST/STATE_UPDATE
- [X] T144 [US5] Test popup refresh: refresh Board window during active round, verify reconnection and state display
- [X] T145 [US5] Test Host closure handling: close Host window, verify Board displays error message
- [X] T146 [US5] Verify all 12 sync event types (per sync-events.md) are properly handled by Board event handler

**Checkpoint**: Synchronization is robust and fault-tolerant. Board can recover from disconnection and maintains real-time sync.

---

## Phase 8: User Story 6 - Accessibility and Display Options (Priority: P3)

**Goal**: Users can toggle high contrast mode and large text mode on the contestant board to ensure visibility on different displays and for users with visual needs.

**Independent Test**: Open the contestant board, toggle high contrast mode and verify color scheme changes, toggle large text mode and verify font sizes increase, and confirm both options work independently and together.

### Implementation for User Story 6

- [X] T147 [P] [US6] Create BoardSettingsService in src/app/services/board-settings.service.ts with boardSettings$ BehaviorSubject
- [X] T148 [US6] Implement BoardSettingsService.toggleHighContrast() to update highContrast boolean in settings
- [X] T149 [US6] Implement BoardSettingsService.toggleLargeText() to update largeText boolean in settings
- [X] T150 [US6] Implement BoardSettingsService.getBoardSettings() to return current settings state
- [X] T151 [US6] Wire BoardMainComponent to subscribe to BoardSettingsService.boardSettings$ and apply CSS classes to root element
- [X] T152 [US6] Create CSS class .high-contrast in src/app/components/board/board-main/board-main.scss with high-contrast color scheme (light text on dark background)
- [X] T153 [US6] Create CSS class .large-text in src/app/components/board/board-main/board-main.scss with font-size increased by 50%+
- [X] T154 [US6] Test CSS classes apply to all Board components (AnswerBoardComponent, ScoreDisplayComponent, StrikeIndicatorComponent, QuestionDisplayComponent)
- [X] T155 [US6] Add accessibility mode toggle controls to Board UI (e.g., in header or settings panel)
- [X] T156 [US6] Implement toggle buttons for high contrast and large text calling BoardSettingsService methods
- [X] T157 [US6] Verify responsive layout still works with large text mode enabled at 1080p (1920x1080) and 4K (3840x2160) resolutions
- [X] T158 [US6] Verify answer reveals display correctly with both high contrast and large text enabled simultaneously
- [X] T159 [US6] Test accessibility modes improve visibility for distance viewing on large displays/projectors

**Checkpoint**: Accessibility features complete. Board is usable in various display environments and for users with different visual needs.

---

## Phase 9: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories and final production readiness

- [X] T160 [P] Add browser confirmation dialog on Host window navigation away during active round (beforeunload event)
- [X] T161 [P] Add error boundary handling in HostDashboardComponent and BoardMainComponent for graceful error display
- [X] T162 [P] Review and optimize AnswerBoardComponent reveal animations for smooth 60fps performance per plan.md goals
- [X] T163 [P] Add console logging for all sync events in development mode for debugging
- [ ] T164 [P] Validate all sync events include sessionId and timestamp per contracts/sync-events.md (verification task - base structure already defined in SyncEvent interface)
- [ ] T165 [P] Test game with 100+ questions loaded per success criteria SC-008
- [ ] T166 [P] Test game with 8 answers on single question, verify Board layout does not break per success criteria SC-010
- [ ] T166a [P] Test CSS Grid layout handles edge cases: questions with 1 answer (minimum) and 8+ answers (maximum) without layout breaking
- [ ] T167 [P] Verify import validation handles malformed questions gracefully with 95%+ success rate per SC-004
- [ ] T168 [P] Test buzzer latency is <50ms per SC-002 (use performance.now() to measure time between keydown event and BuzzerService.buzzerPressed$ emission)
- [ ] T169 [P] Test sync latency is <100ms per SC-003
- [ ] T170 [P] Test offline capability after initial page load per SC-009 (disable network in DevTools, perform full game round to verify no network requests required)
- [X] T171 [P] Update README.md with setup instructions, browser requirements, and quickstart guide
- [X] T172 [P] Validate all functionality works on Chrome 54+, Firefox 38+, Edge 79+, Safari 15.4+ per research.md
- [X] T172a [P] Validate Board window has no interactive game controls (all input elements, buttons, and form fields are display-only per FR-034)
- [ ] T173 Run through all test scenarios in specs/001-family-feud-game/quickstart.md and verify expected behavior
- [ ] T174 Code review for TypeScript strict mode compliance and Angular 19 best practices
- [ ] T175 Final verification of constitution compliance: Component-Based Architecture, Synchronization-First Design, Data Quality, Keyboard Accessibility, Progressive Enhancement, Responsive Display

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies - can start immediately
- **Foundational (Phase 2)**: Depends on Setup completion - BLOCKS all user stories
- **User Stories 1, 2, 3 (Phases 3-5)**: All depend on Foundational phase completion - Core MVP
  - These three stories together form the minimum viable product
  - Can be implemented sequentially or in parallel with sufficient team capacity
- **User Story 4 (Phase 6)**: Depends on User Story 1 (question management builds on question loading)
- **User Story 5 (Phase 7)**: Depends on User Stories 1, 2, 3 (tests full sync across all game states)
- **User Story 6 (Phase 8)**: Depends on User Stories 1-5 (accessibility modes apply to all Board components)
- **Polish (Phase 9)**: Depends on all desired user stories being complete

### User Story Dependencies

- **User Story 1 (P1)**: Can start after Foundational (Phase 2) - No dependencies on other stories
- **User Story 2 (P1)**: Can start after User Story 1 (needs GameStateService and SyncService from US1)
- **User Story 3 (P1)**: Can start after User Story 2 (needs Round state from US2)
- **User Story 4 (P2)**: Can start after User Story 1 (builds on QuestionService)
- **User Story 5 (P2)**: Can start after User Stories 1-3 complete (tests full synchronization)
- **User Story 6 (P3)**: Can start after User Stories 1-5 (applies to all Board components)

### Within Each User Story

**Service Layer → Component Layer Pattern**:
1. Services and models first (business logic and state management)
2. Host components second (user controls and inputs)
3. Board components third (display and visualization)
4. Wire sync events between Host and Board last
5. End-to-end testing of complete story flow

### Parallel Opportunities

**Phase 1 (Setup)**: Tasks T001-T004 can all run in parallel

**Phase 2 (Foundational)**: 
- All model creation tasks T005-T021 can run in parallel
- ValidationService implementation T022-T025 can run after models
- Utility functions T026-T027 can run in parallel with ValidationService

**Within User Story 1**:
- GameStateService (T028-T033), SyncService (T029, T034-T037), QuestionService (T038-T041) can be developed in parallel after models exist
- Host components (T042-T048) can be developed in parallel after services exist
- Board components (T049-T052) can be developed in parallel after services exist

**Within User Story 2**:
- BuzzerService implementation (T056-T061) can run in parallel with GameStateService extensions (T062-T066)
- Host and Board components (T067-T076) can be developed in parallel after services

**Within User Story 3**:
- GameStateService scoring methods (T080-T084) can run first
- All Host components (T085-T093) can be developed in parallel after service methods
- All Board components (T094-T106) can be developed in parallel after service methods

**Within User Story 4**:
- Service methods (T110-T115) can run in parallel
- Component development (T116-T125) can proceed once service methods exist

**Within User Story 5**:
- Service synchronization logic (T129-T133) prerequisite for component work
- Components (T137-T140) can be developed in parallel after service logic

**Within User Story 6**:
- BoardSettingsService (T147-T150) and CSS classes (T152-T154) can be developed in parallel
- Component wiring and testing (T155-T159) follows after service and styles

**Phase 9 (Polish)**: Most tasks T160-T172 can run in parallel as they touch different concerns

---

## Parallel Example: User Story 1

```bash
# After foundational phase completes, these can start together:

# Service layer (parallel):
Task T028: "Create GameStateService with observables"
Task T029: "Create SyncService with BroadcastChannel"  
Task T038: "Create QuestionService with observables"

# After services exist, these can run in parallel:

# Host UI (parallel):
Task T042: "Create HostDashboardComponent"
Task T043: "Create TeamSetupComponent"
Task T046: "Create QuestionLibraryComponent"

# Board UI (parallel):
Task T049: "Create BoardMainComponent"
Task T052: "Create TeamScoreComponent"

# Finally wire everything together:
Task T054: "Wire GameStateService to SyncService events"
Task T055: "Test full setup flow end-to-end"
```

---

## Implementation Strategy

### MVP Scope (Minimum Viable Product)

The MVP consists of **User Stories 1, 2, and 3 only** (Phases 3-5):

- ✅ **User Story 1**: Host setup and configuration
- ✅ **User Story 2**: Face-off buzzer competition  
- ✅ **User Story 3**: Answer reveal and scoring

This MVP delivers a **fully playable game** from setup through scoring. All core mechanics are present.

### Post-MVP Enhancements

- **User Story 4** (P2): Question management and queuing - improves host experience
- **User Story 5** (P2): Enhanced synchronization and state recovery - improves reliability
- **User Story 6** (P3): Accessibility and display options - improves usability

### Incremental Delivery

Each phase can be deployed independently:
1. Complete Phase 1-2 (Foundation) → Services exist, can be tested in isolation
2. Complete Phase 3 (US1) → Host can configure game, Board shows teams → **Deploy Checkpoint 1**
3. Complete Phase 4 (US2) → Add face-off functionality → **Deploy Checkpoint 2**  
4. Complete Phase 5 (US3) → Full game playable → **Deploy MVP**
5. Complete Phase 6 (US4) → Enhanced question management → **Deploy v1.1**
6. Complete Phase 7 (US5) → Robust sync and recovery → **Deploy v1.2**
7. Complete Phase 8 (US6) → Accessibility features → **Deploy v1.3**
8. Complete Phase 9 (Polish) → Production-ready release → **Deploy v2.0**

---

## Summary

- **Total Tasks**: 178
- **Phases**: 9 (Setup, Foundational, 6 User Stories, Polish)
- **User Stories**: 6 total
  - 3 Priority P1 (MVP core gameplay): US1, US2, US3
  - 2 Priority P2 (Enhanced features): US4, US5
  - 1 Priority P3 (Accessibility): US6
- **MVP Task Count**: ~80 tasks (Phases 1-5)
- **Post-MVP Task Count**: ~98 tasks (Phases 6-9)
- **Parallel Opportunities**: Significant parallelization possible within each phase, especially for model creation, service development, and component implementation
- **Independent Test Criteria**: Each user story has clear test scenarios for independent validation
- **Suggested MVP Scope**: User Stories 1, 2, 3 (Phases 3-5) deliver a fully functional Family Feud game

---

## Format Validation

✅ **All tasks follow required checklist format**: `- [ ] [TaskID] [P?] [Story?] Description with file path`

✅ **Task IDs**: Sequential T001-T178 in execution order

✅ **[P] markers**: Present only on parallelizable tasks (different files, no blocking dependencies)

✅ **[Story] labels**: Present on all user story phase tasks (US1-US6), absent on Setup/Foundational/Polish phases

✅ **File paths**: All implementation tasks include specific file paths in src/app/

✅ **Descriptions**: Clear, actionable descriptions with sufficient context for LLM execution
