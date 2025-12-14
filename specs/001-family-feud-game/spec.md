# Feature Specification: Family Feud Game Application

**Feature Branch**: `001-family-feud-game`  
**Created**: December 14, 2025  
**Status**: Draft  
**Input**: User description: "Build an Angular single-page app that runs a Family Feud-style game locally in a browser with two synchronized UIs (host and contestant)"

## Clarifications

### Session 2025-12-14

- Q: When 3 strikes are reached in a round, who decides which team gets the accumulated round points? → A: Host manually chooses which team receives points
- Q: What happens to the game queue when the host manually overrides and selects a question outside the queue? → A: Queue remains unaffected
- Q: Can the host edit team names or buzzer key mappings after the game has started (after first question is loaded)? → A: Yes, editable at any time during the game
- Q: When answers are displayed on the contestant board, should they appear in a specific order? → A: Sorted by point value (highest first)
- Q: Should the game maintain a score history or audit log of all actions taken during the game? → A: No logging needed

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Host Setup and Game Configuration (Priority: P1)

The game host needs to configure a new game session by setting team names, customizing buzzer controls, and loading questions from a question bank before starting any gameplay.

**Why this priority**: This is the foundation that must exist before any gameplay can occur. Without proper setup, no other features can function.

**Independent Test**: Can be fully tested by launching the application, entering team names, configuring buzzer keys, loading questions, and verifying all setup data displays correctly. Delivers immediate value by allowing hosts to prepare for a game session.

**Acceptance Scenarios**:

1. **Given** the host opens the application for the first time, **When** they navigate to the setup section, **Then** they can enter names for Team A and Team B
2. **Given** the host is in setup mode, **When** they configure buzzer key mappings, **Then** the system detects and prevents duplicate key assignments
3. **Given** the host loads the question JSON file, **When** the file contains malformed questions, **Then** the system validates each question, displays import warnings for invalid entries, and proceeds with valid questions only
4. **Given** the host completes setup, **When** they open the contestant board in a popup window, **Then** both windows display synchronized team names and initial game state

---

### User Story 2 - Face-Off Buzzer Competition (Priority: P1)

Teams compete to answer first by pressing their assigned buzzer keys, and the host controls when the buzzer window opens and which team won the face-off.

**Why this priority**: The face-off is the core mechanic that determines which team plays each round. Without this, the game cannot progress beyond setup.

**Independent Test**: Can be fully tested by completing setup, starting a face-off round, having team members press buzzer keys, verifying the first press is detected correctly, displaying the winner on both screens, and allowing the host to reset for retries.

**Acceptance Scenarios**:

1. **Given** the host has loaded a question, **When** they click "Start Face-off", **Then** the question displays on the contestant board with all answers hidden and buzzer system activates
2. **Given** the face-off is active, **When** a team member presses their buzzer key first, **Then** the buzzer locks immediately, displays which team won on both screens, and ignores subsequent key presses
3. **Given** a team has won the face-off, **When** the host clicks "Reset Buzzers", **Then** the system clears the winner and reactivates the buzzers for another attempt
4. **Given** the face-off winner is displayed, **When** the host records a Play or Pass decision, **Then** both screens show the team's choice prominently

---

### User Story 3 - Answer Reveal and Scoring (Priority: P1)

The host reveals correct answers one at a time from the answer board, awards points, tracks strikes, and assigns round points to winning teams while both screens stay synchronized.

**Why this priority**: This is the primary gameplay loop where teams earn points. Without answer reveals and scoring, there is no actual game progression or winner determination.

**Independent Test**: Can be fully tested by starting a round, having the host reveal multiple answers from the list, verifying each reveal displays correctly on the contestant board with points, tracking strikes up to 3, and awarding round points to a team with scores updating on both screens.

**Acceptance Scenarios**:

1. **Given** a round is in play, **When** the host selects an answer to reveal, **Then** the contestant board flips that answer slot to show the answer text and point value, and adds points to the round total
2. **Given** multiple answers have been revealed, **When** the host adds a strike, **Then** the strike indicator increments on the contestant board (up to 3 strikes maximum)
3. **Given** the round has accumulated points, **When** the host clicks "Award round points to Team A", **Then** Team A's total score increases by the round points amount and displays on both screens
4. **Given** the host wants to correct a mistake, **When** they manually override a team score, **Then** the new score replaces the old value and syncs to the contestant board immediately

---

### User Story 4 - Question Management and Queuing (Priority: P2)

The host browses the question library, searches for specific questions, previews answers with point values, and builds a game queue for organized gameplay flow.

**Why this priority**: While gameplay can work with manual question selection, an organized queue system improves the host experience and allows for better game planning.

**Independent Test**: Can be fully tested by opening the question library, using search to filter questions, previewing answer details, adding multiple questions to a queue, and starting questions from the queue in sequence.

**Acceptance Scenarios**:

1. **Given** the host opens the question library, **When** they type text in the search box, **Then** the question list filters to show only questions containing that substring
2. **Given** the host selects a question from the library, **When** they view the preview, **Then** all answers and their point values display (visible only to host, not on contestant board)
3. **Given** the host finds a question they want to use, **When** they click "Add to Queue", **Then** the question appears in the game queue list
4. **Given** the queue contains multiple questions, **When** the host clicks "Next Question", **Then** the system loads the next queued question and displays it on both screens

---

### User Story 5 - Window Synchronization and State Recovery (Priority: P2)

The contestant popup window maintains real-time synchronization with the host window, and recovers current game state if the popup is refreshed or accidentally closed and reopened.

**Why this priority**: Essential for reliable multi-window operation, especially during live gameplay where technical issues can occur. Ensures the game can continue without full restart.

**Independent Test**: Can be fully tested by starting a game with both windows open, performing various game actions, closing and reopening the popup, verifying it re-syncs to current state, and refreshing the popup to confirm state recovery works correctly.

**Acceptance Scenarios**:

1. **Given** both windows are open and a game is in progress, **When** the host performs any action (reveal answer, add strike, award points), **Then** the contestant board updates in real-time within 100 milliseconds
2. **Given** the contestant popup is accidentally closed, **When** the host reopens it, **Then** the popup requests current game state from the host and displays the current round, scores, and revealed answers
3. **Given** the contestant popup is refreshed during gameplay, **When** the page reloads, **Then** the window re-establishes connection with the host and displays the current game state without losing data
4. **Given** the host window is closed, **When** a user attempts to use the contestant popup alone, **Then** the system displays an error message indicating the host window is required

---

### User Story 6 - Accessibility and Display Options (Priority: P3)

Users can toggle high contrast mode and large text mode on the contestant board to ensure visibility on different displays and for users with visual needs.

**Why this priority**: Improves usability and accessibility but is not required for core gameplay functionality. Can be added after the game mechanics are proven.

**Independent Test**: Can be fully tested by opening the contestant board, toggling high contrast mode and verifying color scheme changes, toggling large text mode and verifying font sizes increase, and confirming both options work independently and together.

**Acceptance Scenarios**:

1. **Given** the contestant board is displayed, **When** the user enables high contrast mode, **Then** all text, backgrounds, and UI elements switch to a high-contrast color scheme
2. **Given** the contestant board is displayed, **When** the user enables large text mode, **Then** all text elements increase in size by at least 50% for better visibility on large displays
3. **Given** both accessibility options are enabled, **When** answers are revealed, **Then** the reveals display correctly with both high contrast colors and large text

---

### Edge Cases

- What happens when both teams press their buzzer keys within the same millisecond? (System timestamps each keypress and declares winner based on earliest timestamp)
- How does the system handle if the host tries to reveal the same answer twice? (Reveal button becomes disabled or hidden once an answer is revealed)
- What happens when the host tries to add more than 3 strikes? (Strike button becomes disabled after 3 strikes are recorded)
- How does the system handle questions with only 1 answer vs 8+ answers? (Board dynamically adjusts layout to fit N answer slots)
- What happens when a question contains HTML entities like &x22; in the text? (System decodes common entities during import validation)
- How does the system handle if the popup loses connection temporarily? (Popup continues displaying last known state and attempts reconnection; shows connection status indicator)
- What happens when the host awards points to a team but immediately realizes it was the wrong team? (Host can use manual score override to correct both team scores)
- How does the system handle if the host accidentally navigates away during an active round? (Browser shows "Are you sure you want to leave?" confirmation dialog)

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST load and parse question data from a JSON file where questions are keyed by question text and values are arrays of [answerText, points] pairs
- **FR-002**: System MUST validate each question during import, ensuring every answer follows the [string, number] format, and skip malformed entries
- **FR-002a**: System MUST handle duplicate question text by keeping the first occurrence and logging a warning for subsequent duplicates
- **FR-003**: System MUST decode common HTML entities (minimally &x22;) in question and answer text during import
- **FR-004**: System MUST display import warnings to the host showing all malformed questions that were skipped
- **FR-005**: System MUST allow host to input and edit names for Team A and Team B
- **FR-006**: System MUST provide configurable buzzer key mappings for each team with conflict detection
- **FR-006a**: System MUST allow team names and buzzer keys to be edited at any time during the game (including after first question is loaded)
- **FR-007**: System MUST provide two synchronized UI views accessible via routes: /host (host console) and /board (contestant display)
- **FR-008**: System MUST allow host to open the contestant board in a popup window (1920x1080, no toolbar/menubar)
- **FR-009**: System MUST synchronize game state changes from host to contestant board in real-time
- **FR-010**: System MUST allow the contestant popup to request and receive current game state when it loads or refreshes
- **FR-011**: System MUST provide a question library interface with search/filter by question text substring
- **FR-012**: System MUST show answers and point values to the host but keep them hidden on the contestant board until revealed
- **FR-013**: System MUST allow host to preview any question's complete answer list with point values
- **FR-014**: System MUST allow host to add questions to a game queue
- **FR-015**: System MUST allow host to start the next question from the queue or select any question directly from the library (queue remains unaffected by direct selection)
- **FR-016**: System MUST display the question text on the contestant board when a round starts
- **FR-017**: System MUST provide a face-off mode where buzzer system activates after host clicks "Start Face-off"
- **FR-018**: System MUST detect and lock on the first buzzer key press during face-off, recording which team won
- **FR-019**: System MUST display the face-off winner on both host and contestant screens
- **FR-020**: System MUST allow host to reset buzzers for retry attempts
- **FR-021**: System MUST allow host to record whether the winning team chooses Play or Pass
- **FR-022**: System MUST display the Play/Pass decision prominently on the contestant board
- **FR-023**: System MUST allow host to select and reveal answers one at a time from the unrevealed answer list
- **FR-024**: System MUST display revealed answers on the contestant board showing answer text and point value, with answer slots ordered by point value (highest first)
- **FR-025**: System MUST track and display a running round points total that updates with each revealed answer
- **FR-026**: System MUST allow host to add strikes during a round (maximum 3)
- **FR-027**: System MUST display strike indicators (0-3) on the contestant board with each strike added
- **FR-028**: System MUST allow host to award accumulated round points to either team (including when 3 strikes are reached, giving host control to award to playing or opposing team)
- **FR-029**: System MUST maintain and display total scores for Team A and Team B on both screens
- **FR-030**: System MUST allow host to manually override/correct team scores
- **FR-031**: System MUST provide toggles for high contrast mode and large text mode on the contestant board
- **FR-032**: System MUST prevent host from accidentally navigating away during an active round by showing a browser-native beforeunload confirmation dialog
- **FR-033**: System MUST work entirely in-browser without requiring a backend server
- **FR-034**: Contestant board MUST be read-only with no interactive controls for gameplay

### Key Entities

- **Game State**: Represents the complete current state of a game session including teams, current round, scores, phase, and synchronization data
- **Team**: Represents a competing team with properties: unique identifier, team name, total score, assigned buzzer key
- **Question**: Represents a game question with properties: unique identifier, question text, array of answers with points, source from imported JSON
- **Round**: Represents a single question round including: associated question, array of answer states (revealed/hidden), strike count, accumulated round points, current phase (setup/face-off/playing/ended)
- **Answer**: Represents a single answer option with properties: answer text, point value, revealed state
- **Buzzer Event**: Represents a buzzer press with properties: timestamp, team identifier, locked state (whether further presses are ignored)
- **Game Queue**: Represents an ordered list of question identifiers selected by the host for upcoming rounds
- **Game Phase**: Represents the current state of gameplay (values: SETUP, QUESTION_LOADED, FACEOFF, DECISION, PLAYING, ROUND_ENDED)

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Host can complete full game setup (load questions, configure teams, open popup) in under 3 minutes
- **SC-002**: Buzzer system detects first keypress and locks within 50 milliseconds of the key being pressed
- **SC-003**: All game state changes synchronize from host to contestant board within 100 milliseconds (Board shows connection warning if sync exceeds 500ms or 3 consecutive updates are missed)
- **SC-004**: Question import successfully validates and loads 95% or more of well-formed questions from the provided JSON file
- **SC-005**: Host can conduct a complete game round (face-off, reveals, strikes, scoring) without errors in under 5 minutes
- **SC-006**: Contestant popup successfully recovers and re-syncs state within 2 seconds after being closed and reopened (shows error message if Host doesn't respond within 5 seconds)
- **SC-007**: Both windows remain responsive and usable when displayed on 1080p or 4K screens
- **SC-008**: Host can search and find any question from a library of 100+ questions in under 10 seconds
- **SC-009**: Game runs offline after initial page load without requiring internet connectivity
- **SC-010**: System handles 8 or more answers on a single question board without layout breaking or text becoming unreadable
