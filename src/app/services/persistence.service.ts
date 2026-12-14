import { Injectable } from '@angular/core';
import { GameState } from '../models/game-state';
import { Question } from '../models/question';

/** One undo step: the state before an action plus what the action was. */
export interface HistoryEntry {
  /** Human label of the action this entry undoes, e.g. "Reveal: Bone" */
  label: string;
  /** Snapshot taken immediately before the action */
  state: GameState;
  /** Queue immediately after the action (lets undo keep later queue edits) */
  queueAfter: string[];
}

export interface SavedGame {
  version: 1;
  savedAt: number;
  state: GameState;
  history: HistoryEntry[];
}

export interface SavedAudio {
  muted: boolean;
  volume: number;
}

/**
 * localStorage keys. Bump the `v1` segment when a stored shape changes
 * incompatibly; unknown versions are ignored (treated as "nothing saved").
 */
export const STORAGE_KEYS = {
  /** SavedGame: full GameState (including board settings) + undo history */
  game: 'familyFeud.v1.game',
  /** SavedAudio: { muted, volume } */
  audio: 'familyFeud.v1.audio',
  /** Question[]: questions imported by the host (bundled questions are not stored) */
  importedQuestions: 'familyFeud.v1.importedQuestions',
} as const;

/**
 * Thin, failure-tolerant wrapper around localStorage. Every call is wrapped in
 * try/catch: private mode, disabled storage or a full quota never break gameplay.
 */
@Injectable({ providedIn: 'root' })
export class PersistenceService {
  private read<T>(key: string): T | null {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch (error) {
      console.warn(`[Persistence] Could not read ${key}`, error);
      return null;
    }
  }

  private write(key: string, value: unknown): boolean {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.warn(`[Persistence] Could not write ${key}`, error);
      return false;
    }
  }

  private remove(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      console.warn(`[Persistence] Could not remove ${key}`, error);
    }
  }

  /** @returns false when the browser refused the write (e.g. quota exceeded) */
  saveGame(state: GameState, history: HistoryEntry[]): boolean {
    const saved: SavedGame = { version: 1, savedAt: Date.now(), state, history };
    if (this.write(STORAGE_KEYS.game, saved)) {
      return true;
    }
    // History is the only part that can grow; retry without it.
    return this.write(STORAGE_KEYS.game, { ...saved, history: [] });
  }

  /** @returns the saved game, or null when nothing usable is stored */
  loadGame(): SavedGame | null {
    const saved = this.read<SavedGame>(STORAGE_KEYS.game);
    if (
      !saved ||
      saved.version !== 1 ||
      !saved.state ||
      typeof saved.state.sessionId !== 'string' ||
      !saved.state.teamA ||
      !saved.state.teamB ||
      typeof saved.state.phase !== 'string'
    ) {
      return null;
    }
    return { ...saved, history: Array.isArray(saved.history) ? saved.history : [] };
  }

  clearGame(): void {
    this.remove(STORAGE_KEYS.game);
  }

  saveAudio(audio: SavedAudio): boolean {
    return this.write(STORAGE_KEYS.audio, audio);
  }

  loadAudio(): SavedAudio | null {
    const saved = this.read<SavedAudio>(STORAGE_KEYS.audio);
    if (!saved || typeof saved.muted !== 'boolean' || typeof saved.volume !== 'number') {
      return null;
    }
    return { muted: saved.muted, volume: Math.max(0, Math.min(1, saved.volume)) };
  }

  saveImportedQuestions(questions: Question[]): boolean {
    return this.write(STORAGE_KEYS.importedQuestions, questions);
  }

  loadImportedQuestions(): Question[] {
    const saved = this.read<Question[]>(STORAGE_KEYS.importedQuestions);
    if (!Array.isArray(saved)) {
      return [];
    }
    return saved.filter(
      (question) =>
        question &&
        typeof question.id === 'string' &&
        typeof question.questionText === 'string' &&
        Array.isArray(question.answers)
    );
  }

  /** Removes every key this app owns (game, audio, imported questions). */
  clearAll(): void {
    Object.values(STORAGE_KEYS).forEach((key) => this.remove(key));
  }
}
