/**
 * Details about a question that failed validation
 */
export interface QuestionValidationError {
  /** Question text that failed (or partial if malformed) */
  questionText: string;

  /** Reason for validation failure */
  reason: string;

  /** Original raw data that failed */
  rawData: any;
}
