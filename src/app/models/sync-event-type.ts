/**
 * All possible synchronization event types for Host → Board communication
 */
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
  HEARTBEAT = 'HEARTBEAT',

  /** Board settings updated */
  BOARD_SETTINGS_UPDATE = 'BOARD_SETTINGS_UPDATE',
}
