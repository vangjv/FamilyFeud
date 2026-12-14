import { Injectable } from '@angular/core';
import { Question } from '../models/question';
import { Answer } from '../models/answer';
import { QuestionValidationResult } from '../models/question-validation-result';
import { QuestionValidationError } from '../models/question-validation-error';
import { decodeHTMLEntities } from '../utils/html-entity-decoder';

/**
 * Service for validating and sanitizing question data from imported JSON
 */
@Injectable({
  providedIn: 'root',
})
export class ValidationService {
  /** Longest question text the board can fit (characters, after entity decoding) */
  static readonly MAX_QUESTION_LENGTH = 160;

  /** Longest answer text an answer tile can fit (characters, after entity decoding) */
  static readonly MAX_ANSWER_LENGTH = 40;

  /**
   * Decodes HTML entities in text using textarea element
   * Handles entities like &#x22; ("), &amp; (&), &lt; (<), &gt; (>), etc.
   *
   * @param text Text containing HTML entities
   * @returns Decoded text with entities converted to their character representations
   */
  decodeHTMLEntities(text: string): string {
    return decodeHTMLEntities(text);
  }

  /**
   * Validates a single answer to ensure it has non-empty text and positive points
   *
   * @param answerData Raw answer data [text, points]
   * @returns true if valid, false otherwise
   */
  validateAnswer(answerData: any): boolean {
    // Check if it's an array with exactly 2 elements
    if (!Array.isArray(answerData) || answerData.length !== 2) {
      return false;
    }

    const [text, points] = answerData;

    // Check if text is a non-empty string
    if (typeof text !== 'string' || text.trim().length === 0) {
      return false;
    }

    // Check if points is a positive number
    if (typeof points !== 'number' || points <= 0 || !isFinite(points)) {
      return false;
    }

    return true;
  }

  /**
   * Validates a question and its answers, ensuring proper format
   *
   * @param questionText The question text
   * @param answersData Raw answers array [[text, points], ...]
   * @returns Object with validation result and error message if invalid
   */
  validateQuestion(
    questionText: string,
    answersData: any
  ): { valid: boolean; error?: string } {
    // Check if question text is non-empty
    if (!questionText || questionText.trim().length === 0) {
      return { valid: false, error: 'Question text is empty' };
    }

    if (questionText.length > ValidationService.MAX_QUESTION_LENGTH) {
      return {
        valid: false,
        error: `Question text is ${questionText.length} characters; the maximum is ${ValidationService.MAX_QUESTION_LENGTH}`,
      };
    }

    // Check if answers is an array
    if (!Array.isArray(answersData)) {
      return { valid: false, error: 'Answers is not an array' };
    }

    // Check if answers array is empty
    if (answersData.length === 0) {
      return { valid: false, error: 'Answer array is empty' };
    }

    // Check if answers array has more than 8 items
    if (answersData.length > 8) {
      return { valid: false, error: 'Answer array has more than 8 items' };
    }

    // Validate each answer
    for (let i = 0; i < answersData.length; i++) {
      if (!this.validateAnswer(answersData[i])) {
        return {
          valid: false,
          error: `Answer at index ${i} is not [string, number] format`,
        };
      }

      const answerText = this.decodeHTMLEntities(answersData[i][0] as string);
      if (answerText.length > ValidationService.MAX_ANSWER_LENGTH) {
        return {
          valid: false,
          error: `Answer "${answerText.slice(0, 20)}…" is ${answerText.length} characters; the maximum is ${ValidationService.MAX_ANSWER_LENGTH}`,
        };
      }
    }

    return { valid: true };
  }

  /**
   * Imports and validates questions from raw JSON data
   *
   * @param rawData Raw JSON data where keys are question texts and values are answer arrays
   * @returns QuestionValidationResult with valid questions and errors for invalid ones
   */
  importQuestions(rawData: any): QuestionValidationResult {
    const valid: Question[] = [];
    const invalid: QuestionValidationError[] = [];
    let entitiesDecoded = 0;
    let totalProcessed = 0;

    // Track seen question texts to detect duplicates
    const seenQuestions = new Set<string>();

    if (!rawData || typeof rawData !== 'object') {
      return {
        valid: [],
        invalid: [
          {
            questionText: '',
            reason: 'Invalid JSON data',
            rawData,
          },
        ],
        entitiesDecoded: 0,
        totalProcessed: 0,
      };
    }

    for (const [rawQuestionText, answersData] of Object.entries(rawData)) {
      totalProcessed++;

      // Decode HTML entities in question text
      const decodedQuestionText = this.decodeHTMLEntities(rawQuestionText);
      if (decodedQuestionText !== rawQuestionText) {
        entitiesDecoded++;
      }

      // Check for duplicate questions
      if (seenQuestions.has(decodedQuestionText)) {
        invalid.push({
          questionText: decodedQuestionText,
          reason: 'Duplicate question text (keeping first occurrence)',
          rawData: { question: rawQuestionText, answers: answersData },
        });
        continue;
      }

      // Validate the question
      const validation = this.validateQuestion(
        decodedQuestionText,
        answersData
      );

      if (!validation.valid) {
        invalid.push({
          questionText: decodedQuestionText,
          reason: validation.error || 'Unknown validation error',
          rawData: { question: rawQuestionText, answers: answersData },
        });
        continue;
      }

      // Process answers
      const answers: Answer[] = [];
      for (let i = 0; i < (answersData as any[]).length; i++) {
        const [rawAnswerText, points] = (answersData as any[])[i];

        // Decode HTML entities in answer text
        const decodedAnswerText = this.decodeHTMLEntities(rawAnswerText);
        if (decodedAnswerText !== rawAnswerText) {
          entitiesDecoded++;
        }

        // Generate stable ID based on answer text before sorting
        // This ensures answer IDs remain consistent after point-based sorting
        const answerId = this.generateAnswerId(decodedAnswerText, i);

        answers.push({
          id: answerId,
          text: decodedAnswerText,
          points: points,
        });
      }

      // Sort answers by points (highest first)
      answers.sort((a, b) => b.points - a.points);

      // Generate question ID (simple hash of question text)
      const questionId = this.generateQuestionId(decodedQuestionText);

      // Add to valid questions
      valid.push({
        id: questionId,
        questionText: decodedQuestionText,
        answers,
        source: 'imported',
      });

      seenQuestions.add(decodedQuestionText);
    }

    return {
      valid,
      invalid,
      entitiesDecoded,
      totalProcessed,
    };
  }

  /**
   * Generates a unique ID for a question based on its text
   *
   * @param questionText The question text
   * @returns A unique ID string
   */
  private generateQuestionId(questionText: string): string {
    // Simple hash function for question ID generation
    let hash = 0;
    for (let i = 0; i < questionText.length; i++) {
      const char = questionText.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return `q_${Math.abs(hash)}`;
  }

  /**
   * Generates a stable ID for an answer based on its text and position
   *
   * @param answerText The answer text
   * @param index The original index of the answer
   * @returns A unique ID string
   */
  private generateAnswerId(answerText: string, index: number): string {
    // Generate a hash of the answer text for stability across sorting
    let hash = 0;
    for (let i = 0; i < answerText.length; i++) {
      const char = answerText.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    // Include original index to handle duplicate answer texts
    return `a_${Math.abs(hash)}_${index}`;
  }
}
