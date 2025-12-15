# Family Feud Game Application

A dual-window Family Feud game built with **Angular 19+** where a Host window controls gameplay and syncs in real-time to a read-only Board window using the BroadcastChannel API. Perfect for hosting game nights, events, or just having fun with family and friends!

## ✨ Features

- **🎮 Dual-Window Architecture**: Host controls + Board display for separate screens/projector
- **⚡ Real-time Synchronization**: Sub-100ms sync between Host and Board via BroadcastChannel API
- **🔊 Buzzer Competition**: Keyboard-based buzzer system with configurable keys and conflict detection
- **🎯 Answer Reveals**: Smooth animations for revealing answers with point tracking
- **📊 Score Management**: Automatic and manual scoring with strike tracking (up to 3)
- **📚 Question Library**: Import questions from JSON, search, queue, and preview
- **♿ Accessibility**: High contrast mode and large text mode for different displays
- **🔌 Offline Capable**: Fully functional after initial page load (no backend required)

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18+ and **npm** 9+ installed
- Modern browser: Chrome 54+, Firefox 38+, Edge 79+, or Safari 15.4+

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd FamilyFeud

# Install dependencies
npm install

# Start development server
npm start
```

### Running the Game

1. **Start the server**: `npm start` (opens at `http://localhost:4200/host`)
2. **Open Host Dashboard**: Automatically opens, or navigate to `/host`
3. **Configure Teams**: Set team names and buzzer keys (default: `a` for Team A, `l` for Team B)
4. **Load Questions**: Import `allQuestions.json` or your own question file
5. **Open Board Window**: Click "🖥️ Open Board Window" button (opens popup at `/board`)
6. **Position Board**: Move Board window to second screen/projector
7. **Play Game**: Use Host controls to run face-offs, reveal answers, track strikes, award points!

### Sample Question Format

Questions are stored in JSON format (see `allQuestions.json`):

```json
{
  "Name something you'd find in a kitchen": [
    ["Refrigerator", 45],
    ["Stove", 32],
    ["Sink", 18],
    ["Microwave", 5]
  ]
}
```

Each answer is `[text, points]` - answers are automatically sorted by points (highest first).

## 🎯 Project Constitution

This project follows a set of **core principles** documented in [`.specify/memory/constitution.md`](.specify/memory/constitution.md). All contributors must review and comply with these principles:

- **Component-Based Architecture**: Single responsibility, service-managed state
- **Synchronization-First Design**: Host = source of truth, Board = read-only display
- **Data Quality & Validation**: Validates and decodes HTML entities in questions
- **Keyboard Accessibility**: Conflict detection, configurable keys, no F1-F12
- **Progressive Enhancement**: MVP-first, offline-capable
- **Responsive Display**: 1080p and 4K support with accessibility modes

See the constitution for detailed requirements and rationale.

## 🎮 Gameplay Guide

### Host Controls

1. **Team Setup**: Configure team names and buzzer keys (avoid conflicts!)
2. **Question Management**: Search, preview, and queue questions
3. **Face-Off**: Start buzzer competition - first team to press wins
4. **Decision**: Winner chooses Play or Pass
5. **Answer Reveal**: Click answers to reveal and add points to round total
6. **Strike Management**: Add strikes (max 3) for incorrect guesses
7. **Award Points**: Give round points to winning team

### Board Display

The Board window is **read-only** and shows:
- Question text
- Answer slots (revealed as host clicks them)
- Current round points
- Team scores
- Strike indicators (0-3)
- Face-off winner and Play/Pass decisions

### Accessibility Features

On the **Board window**, toggle:
- **🌓 High Contrast**: Black background, white text for better visibility
- **🔤 Large Text**: Increases font sizes by 50%+ for distance viewing

Settings are saved in localStorage and persist across sessions.

## 🏗️ Architecture

### Tech Stack

- **Angular 19+** with standalone components (no NgModules)
- **TypeScript** (strict mode)
- **Angular Material** (Host UI)
- **@ngbracket/ngx-layout** (responsive layouts)
- **RxJS** (reactive state management)
- **BroadcastChannel API** (window synchronization)

### Project Structure

```
src/app/
├── components/
│   ├── host/          # Host dashboard and controls
│   ├── board/         # Board display components
│   └── shared/        # Shared components (scores, status)
├── services/          # Business logic and state management
├── models/            # TypeScript interfaces
└── utils/             # Helper functions
```

### Key Services

- **GameStateService**: Single source of truth for game state
- **SyncService**: BroadcastChannel messaging between Host/Board
- **BuzzerService**: Keyboard event handling for face-offs
- **QuestionService**: Question import, validation, search
- **ValidationService**: HTML entity decoding, data validation
- **BoardSettingsService**: Accessibility settings (high contrast, large text)

## 🛠️ Development

### Development Server

```bash
npm start
# Opens http://localhost:4200/host
```

The app will automatically reload when you modify source files.

### Building for Production

```bash
npm run build
# Output: dist/family-feud/browser/
```

Optimized for performance with production builds.

### Code Scaffolding

Generate new components using Angular CLI:

```bash
ng generate component component-name
ng generate service service-name
ng generate --help  # See all options
```

### Testing

This is a hobby project without formal testing requirements. The `npm test` command exists but tests are not maintained.

## 🌐 Browser Requirements

| Browser | Minimum Version | Notes |
|---------|----------------|-------|
| Chrome  | 54+ | ✅ Recommended |
| Firefox | 38+ | ✅ Supported |
| Edge    | 79+ | ✅ Supported |
| Safari  | 15.4+ | ⚠️ BroadcastChannel support varies |

**Required APIs**:
- BroadcastChannel (cross-window messaging)
- localStorage (settings persistence)
- CSS Grid (responsive layouts)
- ES6+ (Arrow functions, async/await)

## 📚 Documentation

- **Spec**: [`specs/001-family-feud-game/spec.md`](specs/001-family-feud-game/spec.md) - Feature requirements
- **Data Model**: [`specs/001-family-feud-game/data-model.md`](specs/001-family-feud-game/data-model.md) - All interfaces
- **Sync Events**: [`specs/001-family-feud-game/contracts/sync-events.md`](specs/001-family-feud-game/contracts/sync-events.md) - Event definitions
- **Quickstart**: [`specs/001-family-feud-game/quickstart.md`](specs/001-family-feud-game/quickstart.md) - Integration guide

## 🤝 Contributing

1. Review the **constitution** in `.specify/memory/constitution.md`
2. Follow **Angular best practices** (standalone components, signals, strict TypeScript)
3. Maintain **single source of truth** pattern (Host → Board)
4. Validate **all external data** (questions, localStorage)
5. Test with **dual windows** (Host + Board popup)

## 📝 License

This is a hobby project. See LICENSE file for details.

## 🙏 Acknowledgments

Built with Angular 19+ and inspired by the classic Family Feud game show. Question data sourced from public question banks.
