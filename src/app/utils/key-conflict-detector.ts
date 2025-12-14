import { KeyConflictResult } from '../models/key-conflict-result';

/**
 * List of reserved keys that cannot be used as buzzer keys
 */
const RESERVED_KEYS = [
  'F1',
  'F2',
  'F3',
  'F4',
  'F5',
  'F6',
  'F7',
  'F8',
  'F9',
  'F10',
  'F11',
  'F12',
];

/**
 * Checks if a key is reserved and cannot be used as a buzzer key
 *
 * @param key The key to check
 * @returns true if the key is reserved (F1-F12, Ctrl/Cmd/Alt combos)
 */
export function isReservedKey(key: string): boolean {
  return RESERVED_KEYS.includes(key);
}

/**
 * Detects conflicts between two buzzer keys
 *
 * @param keyA Team A's buzzer key
 * @param keyB Team B's buzzer key
 * @returns KeyConflictResult indicating if there's a conflict
 */
export function detectKeyConflict(
  keyA: string,
  keyB: string
): KeyConflictResult {
  // Check if keys are the same
  if (keyA && keyB && keyA.toLowerCase() === keyB.toLowerCase()) {
    return {
      hasConflict: true,
      conflictingKey: keyA,
      message: `Both teams cannot use the same key: "${keyA}"`,
    };
  }

  // Check if either key is reserved
  if (isReservedKey(keyA)) {
    return {
      hasConflict: true,
      conflictingKey: keyA,
      message: `Key "${keyA}" is reserved and cannot be used as a buzzer key`,
    };
  }

  if (isReservedKey(keyB)) {
    return {
      hasConflict: true,
      conflictingKey: keyB,
      message: `Key "${keyB}" is reserved and cannot be used as a buzzer key`,
    };
  }

  // No conflicts
  return {
    hasConflict: false,
    conflictingKey: null,
    message: null,
  };
}
