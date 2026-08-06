import { Answer } from './answer';

/**
 * A game question with multiple answer options and point values
 */
export interface Question {
  /** Unique identifier (hash or UUID) */
  id: string;

  /** Question text displayed to players */
  questionText: string;

  /** Array of possible answers with point values */
  answers: Answer[];

  /** Source of question (for debugging/tracking) */
  source: 'bundled' | 'imported' | 'custom';
}
