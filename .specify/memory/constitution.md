<!--
Sync Impact Report:
- Version: 1.0.0 → 2.0.0 (MAJOR: Removal of Test-First Development principle)
- Modified principles:
  - Principle I: Component-Based Architecture (removed testing requirements)
  - Principle VII → VI: Responsive Display & Accessibility (renumbered)
  - Principle VI → V: Progressive Enhancement & MVP-First (renumbered)
  - Principle V → IV: Keyboard Accessibility & Conflict Prevention (renumbered)
  - Principle IV → III: Data Quality & Validation (renumbered)
- Added sections: None
- Removed sections: Principle III (Test-First Development) - removed entirely per user request for hobby app
- Templates requiring updates:
  ✅ plan-template.md (updated: removed Test-First from constitution check)
  ✅ tasks-template.md (updated: made tests optional everywhere, updated description)
  ✅ README.md (updated: removed Test-First Development reference)
- Follow-up TODOs: None
- Amendment Rationale: This is a hobby app without formal testing requirements. Removed TDD mandate to simplify development workflow.
-->

# Family Feud Game Constitution

## Core Principles

### 0. No Tests

Don't write any tests.  This is a game being built for fun and possibly single use.

### I. Component-Based Architecture

All features MUST be implemented as standalone, reusable Angular components with clear boundaries:

- Each component MUST have a single, well-defined responsibility
- Shared state MUST be managed through Angular services with clear ownership
- Components MUST NOT directly access or manipulate state owned by other components
- All inter-component communication MUST use either:
  - Service-based state management (for related components)
  - Angular's @Input/@Output mechanism (for parent-child relationships)
  - BroadcastChannel API or window.postMessage (for cross-window synchronization only)

**Rationale**: Component-based architecture ensures maintainability and clear separation of concerns as the game grows in complexity. This prevents tight coupling and makes future enhancements predictable.

### II. Synchronization-First Design

All state changes MUST consider both Host and Board UI synchronization from inception:

- The Host window is the SINGLE source of truth for all game state
- Board window MUST be read-only; it subscribes to state changes but never mutates state
- Every state mutation MUST trigger synchronization events to connected windows
- Board window MUST implement reconnection logic to handle page reloads
- All sync events MUST include full state snapshots or reliable delta updates
- NO gameplay logic may execute in the Board window; all decisions occur in Host

**Rationale**: The dual-window architecture is core to the product experience. Building sync considerations into every feature from the start prevents race conditions, inconsistent state, and complex refactoring later.

### III. Data Quality & Validation

All external data MUST be validated and sanitized before use:

- Question JSON MUST be validated on import with error reporting
- Common HTML entities (e.g., `&x22;`) MUST be decoded automatically  
- Malformed questions MUST be skipped with clear warnings shown to the host
- Answer structure MUST be validated: exactly `[string, number]` pairs
- Import process MUST continue gracefully even when individual questions fail
- Host MUST see a "Data Health" panel listing all import warnings and skipped questions

**Rationale**: The provided question bank has known data quality issues. Building robust validation prevents crashes, confusing behavior, and poor user experience. Transparent error reporting empowers the host to understand and address data problems.

### IV. Keyboard Accessibility & Conflict Prevention

All keyboard interactions MUST be configurable, conflict-free, and clearly communicated:

- Buzzer keys MUST be fully configurable by the host
- System MUST detect and prevent key conflicts (same key for both teams)
- All active keyboard shortcuts MUST be visible in the UI
- Host keyboard shortcuts MUST NOT conflict with standard browser/OS shortcuts
- Game MUST implement keyboard event capture only when appropriate (during face-off)
- Host MUST be able to enable/disable keyboard capture for specific game phases

**Rationale**: Keyboard-driven gameplay is central to the face-off experience. Configurability ensures the game works across different keyboard layouts and user preferences. Conflict detection prevents frustrating bugs and unclear behavior.

### V. Progressive Enhancement & MVP-First

Features MUST be built in prioritized layers, shipping the simplest viable version first:

- Core game loop (question → face-off → reveal → scoring) is the MVP
- Animations, transitions, and visual polish are secondary enhancements
- Sound effects, advanced theming, and Fast Money mode are explicitly deferred
- Each user story MUST be independently deliverable
- New features MUST NOT block or break existing functionality
- Complexity MUST be justified; YAGNI (You Aren't Gonna Need It) applies

**Rationale**: Delivering a working, playable game quickly is more valuable than a feature-rich but incomplete experience. Progressive enhancement allows iterative improvement based on real usage and feedback.

### VI. Responsive Display & Accessibility

The Board UI MUST work seamlessly on various display sizes and accommodate accessibility needs:

- Board layout MUST be responsive for 1080p and 4K displays
- Text MUST remain readable when projected or viewed from a distance
- High contrast mode toggle MUST be available for visibility
- Large text mode toggle MUST be available for accessibility
- Answer reveals, strikes, and score updates MUST use clear visual indicators
- Board MUST remain usable even if animations are disabled or fail

**Rationale**: The Board is intended for display on TVs, projectors, or secondary monitors with diverse resolutions. Accessibility features ensure the game is inclusive and usable in various environments.

## Technology Standards

### Angular & TypeScript

- Angular version: 19 or later (currently Angular 20+ per package.json)
- TypeScript strict mode MUST be enabled
- All code MUST use Angular standalone components (no NgModules)
- RxJS observables MUST be used for reactive state management
- Angular Material MUST be used for Host UI components
- ngx-layout MAY be used for responsive layout when beneficial

### Code Quality

- Prettier MUST be used for code formatting (config in package.json)
- Print width: 100 characters, single quotes enabled
- ESLint or similar linting MUST be configured and enforced
- All functions and complex logic MUST have TSDoc comments
- Meaningful variable and function names are REQUIRED; avoid abbreviations unless standard (e.g., `btn` for button)

## Development Workflow

### Feature Development Process

1. **Spec Review**: All features begin with a written specification in `/specs/###-feature-name/spec.md`
2. **Plan Creation**: Use `/speckit.plan` to generate implementation plan with constitution compliance check
3. **Implementation**: Build feature in small, incremental steps
4. **Synchronization Verification**: Test Host ↔ Board sync for any state-affecting feature
5. **Code Review**: Verify compliance with all constitution principles before merge

### Constitution Compliance Gates

All feature plans and PRs MUST verify:

- ✅ Component boundaries are clear and single-responsibility
- ✅ Host/Board synchronization is documented and implemented
- ✅ Data validation is present for any external inputs
- ✅ Keyboard interactions are conflict-free
- ✅ Feature is MVP-focused; complexity is justified
- ✅ UI is responsive and accessibility-aware

### Documentation Requirements

- All features MUST update relevant documentation (README, spec, quickstart as applicable)
- Complex game state transitions MUST be documented with state diagrams or flow descriptions
- Synchronization events MUST be documented with payload examples
- Keyboard shortcuts MUST be listed in user-facing documentation

## Governance

This constitution supersedes all other practices and conventions:

- All features, changes, and PRs MUST comply with these principles
- Violations MUST be justified in writing in the plan's "Complexity Tracking" section
- Amendments require:
  - Documented rationale for the change
  - Impact analysis on existing features
  - Approval in project discussion or issue tracking
  - Version bump and update to dependent templates
- Constitution compliance is reviewed during:
  - Plan generation (`/speckit.plan`)
  - Task breakdown (`/speckit.tasks`)  
  - Code review before merge

**Complexity Justification**: Any deviation from these principles MUST include:
- Clear explanation of why the principle cannot be followed
- Alternative approach and its tradeoffs
- Mitigation plan for risks introduced
- Approval from project maintainer or team lead

**Version**: 2.0.0 | **Ratified**: 2025-12-14 | **Last Amended**: 2025-12-14
