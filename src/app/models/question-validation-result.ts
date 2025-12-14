import { Question } from './question';
import { QuestionValidationError } from './question-validation-error';

/**
 * Result of question import validation process
 */
export interface QuestionValidationResult {
  /** Successfully validated questions */
  valid: Question[];

  /** Questions that failed validation */
  invalid: QuestionValidationError[];

  /** Count of HTML entities decoded */
  entitiesDecoded: number;

  /** Total questions processed */
  totalProcessed: number;
}
