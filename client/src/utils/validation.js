import { MAX_NAME_LENGTH } from './constants.js';

/**
 * Trims name, validates length (1-MAX_NAME_LENGTH), allows Cyrillic/Latin letters, digits, spaces, hyphens, underscores.
 * Blocks special characters.
 * @param {string} name 
 * @returns {boolean}
 */
export function validateName(name) {
  if (typeof name !== 'string') return false;
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > MAX_NAME_LENGTH) return false;

  const regex = /^[a-zA-Z0-9\s\-_а-яА-ЯёЁ\u0400-\u04FF]+$/u;
  return regex.test(trimmed);
}

/**
 * Validates that the Room ID is a valid UUID v4 format.
 * @param {string} roomId 
 * @returns {boolean}
 */
export function validateRoomId(roomId) {
  if (typeof roomId !== 'string') return false;
  const uuidV4Regex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidV4Regex.test(roomId);
}
