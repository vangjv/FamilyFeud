import { KeyConflictResult } from '../models/key-conflict-result';

const NO_CONFLICT: KeyConflictResult = {
  hasConflict: false,
  conflictingKey: null,
  message: null,
};

/** Friendly names for `KeyboardEvent.key` values that can never be buzzer keys. */
const RESERVED_KEY_LABELS: Record<string, string> = {
  ' ': 'Space',
  Spacebar: 'Space',
  Control: 'Ctrl',
  Meta: 'the Windows/Command key',
  Escape: 'Esc',
};

/**
 * Checks if a key is reserved and cannot be used as a buzzer key.
 *
 * Only single printable, non-space characters (letters, digits, punctuation) are
 * allowed. That excludes every named key: modifiers (Shift, Control, Alt, Meta,
 * CapsLock), Tab, Enter, Escape, Space, arrows, Backspace, Delete and F-keys.
 * Those keys either move focus, activate the focused button, or never produce a
 * usable keydown on their own.
 *
 * @param key A `KeyboardEvent.key` value
 */
export function isReservedKey(key: string): boolean {
  return !key || key.length !== 1 || key.trim().length === 0;
}

/** Normalises a buzzer key for storage and comparison. */
export function normalizeBuzzerKey(key: string): string {
  return (key ?? '').toLowerCase();
}

/**
 * Validates a single buzzer key.
 *
 * @returns a KeyConflictResult whose `hasConflict` is true (with a message for the
 * host) when the key cannot be used.
 */
export function validateBuzzerKey(key: string): KeyConflictResult {
  if (!key) {
    return { hasConflict: true, conflictingKey: key, message: 'Press a letter, digit or symbol key.' };
  }

  if (isReservedKey(key)) {
    const label = RESERVED_KEY_LABELS[key] ?? key;
    return {
      hasConflict: true,
      conflictingKey: key,
      message: `${label} cannot be a buzzer key. Use a single letter, digit or symbol key.`,
    };
  }

  return NO_CONFLICT;
}

/**
 * Detects conflicts between two buzzer keys
 *
 * @param keyA Team A's buzzer key
 * @param keyB Team B's buzzer key
 * @returns KeyConflictResult indicating if there's a conflict
 */
export function detectKeyConflict(keyA: string, keyB: string): KeyConflictResult {
  for (const key of [keyA, keyB]) {
    const validity = validateBuzzerKey(key);
    if (validity.hasConflict) {
      return validity;
    }
  }

  if (normalizeBuzzerKey(keyA) === normalizeBuzzerKey(keyB)) {
    return {
      hasConflict: true,
      conflictingKey: keyA,
      message: `Both teams cannot use the same key: "${keyA}"`,
    };
  }

  return NO_CONFLICT;
}
