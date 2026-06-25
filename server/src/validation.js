/**
 * Escapes special HTML characters in a string.
 * @param {string} str 
 * @returns {string}
 */
export function escapeHtml(str) {
  if (typeof str !== 'string') return '';
  const escapeMap = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#x27;',
    '/': '&#x2F;'
  };
  return str.replace(/[&<>"'/]/g, (match) => escapeMap[match]);
}

/**
 * Trims name, validates length (1-30), allows Cyrillic/Latin letters, digits, spaces, hyphens, underscores.
 * Blocks special characters. Sanitizes using HTML escaping.
 * @param {string} name 
 * @returns {boolean}
 */
export function validateName(name) {
  if (typeof name !== 'string') return false;
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > 30) return false;

  // Allows Cyrillic/Latin letters, digits, spaces (including multiple), hyphens, underscores.
  // Cyrillic letters: \u0400-\u04FF and а-яА-ЯёЁ
  const regex = /^[a-zA-Z0-9\s\-_а-яА-ЯёЁ\u0400-\u04FF]+$/u;
  if (!regex.test(trimmed)) {
    return false;
  }

  // Sanitizes using HTML escaping
  const sanitized = escapeHtml(trimmed);
  // For a valid name, sanitized will match trimmed because all special characters are blocked by the regex.
  return true;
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

/**
 * Trims, caps at 1000 characters, sanitizes using HTML escaping.
 * @param {string} text 
 * @returns {string}
 */
export function sanitizeMessage(text) {
  if (typeof text !== 'string') return '';
  const trimmed = text.trim();
  const capped = trimmed.slice(0, 1000);
  return escapeHtml(capped);
}
