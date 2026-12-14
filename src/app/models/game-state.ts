import { GamePhase } from './game-phase';
import { Team } from './team';
import { Round } from './round';
import { BoardSettings } from './board-settings';

/**
 * The complete state of an active game session.
 * This is the root entity synchronized from Host to Board.
 */
export interface GameState {
  /** Unique identifier for this game session (changes on New Game) */
  sessionId: string;

  /** Current game phase */
  phase: GamePhase;

  /** Team A configuration and score */
  teamA: Team;

  /** Team B configuration and score */
  teamB: Team;

  /** Currently loaded round (null if no round loaded). Kept during ROUND_ENDED. */
  currentRound: Round | null;

  /** Queue of question IDs for upcoming rounds */
  questionQueue: string[];

  /** IDs of questions whose round has been scored in this game */
  usedQuestionIds: string[];

  /** Number of the currently loaded or most recently completed round */
  roundNumber: number;

  /** Setting: number of regular rounds in a game (1–10) */
  maxRounds: number;

  /**
   * Number of rounds permitted in THIS game. Equals maxRounds until a sudden-death
   * tiebreak is started, which raises it to roundNumber + 1.
   */
  roundLimit: number;

  /** True once a sudden-death tiebreak has been started; rounds loaded from then on are ×1 */
  tiebreak: boolean;

  /** Winner once the game is over, or DRAW for a tie (null until GAME_OVER) */
  gameWinner: 'A' | 'B' | 'DRAW' | null;

  /** Board display settings */
  boardSettings: BoardSettings;

  /** Whether the question text is visible on the board (true = visible, false = hidden) */
  questionVisible: boolean;

  /** Unix timestamp of last state update (for sync verification) */
  lastUpdated: number;
}
