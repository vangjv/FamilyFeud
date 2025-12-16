import { GamePhase } from './game-phase';
import { Team } from './team';
import { Round } from './round';
import { BoardSettings } from './board-settings';

/**
 * The complete state of an active game session.
 * This is the root entity synchronized from Host to Board.
 */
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
