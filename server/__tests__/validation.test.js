import { describe, it, expect } from 'vitest';
import { validateName, validateRoomId, sanitizeMessage } from '../src/validation.js';

describe('Validation Utilities', () => {
  describe('validateName', () => {
    it('should validate names within 1 to 30 characters', () => {
      expect(validateName('A')).toBe(true);
      expect(validateName('a'.repeat(30))).toBe(true);
      expect(validateName('a'.repeat(31))).toBe(false);
      expect(validateName('')).toBe(false);
      expect(validateName('   ')).toBe(false);
    });

    it('should trim name before checking length', () => {
      expect(validateName('  John Doe  ')).toBe(true);
      expect(validateName(' ' + 'a'.repeat(30) + ' ')).toBe(true);
      expect(validateName(' ' + 'a'.repeat(31) + ' ')).toBe(false);
    });

    it('should allow Latin, Cyrillic, digits, spaces, hyphens, and underscores', () => {
      expect(validateName('John Doe 123-_')).toBe(true);
      expect(validateName('Иван Петров')).toBe(true);
      expect(validateName('Кирилл-123_')).toBe(true);
    });

    it('should block special characters', () => {
      expect(validateName('John<Doe')).toBe(false);
      expect(validateName('John>Doe')).toBe(false);
      expect(validateName('John&Doe')).toBe(false);
      expect(validateName('John"Doe')).toBe(false);
      expect(validateName("John'Doe")).toBe(false);
      expect(validateName('John/Doe')).toBe(false);
      expect(validateName('John$Doe')).toBe(false);
      expect(validateName('John@Doe')).toBe(false);
    });

    it('should return false for non-string inputs', () => {
      expect(validateName(null)).toBe(false);
      expect(validateName(undefined)).toBe(false);
      expect(validateName(123)).toBe(false);
      expect(validateName({})).toBe(false);
    });
  });

  describe('validateRoomId', () => {
    it('should validate standard UUID v4', () => {
      expect(validateRoomId('9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d')).toBe(true);
      expect(validateRoomId('9B1DEB4D-3B7D-4BAD-9BDD-2B0D7B3DCB6D')).toBe(true);
    });

    it('should block invalid UUID formats', () => {
      expect(validateRoomId('9b1deb4d-3b7d-3bad-9bdd-2b0d7b3dcb6d')).toBe(false); // bad version
      expect(validateRoomId('9b1deb4d-3b7d-4bad-5bdd-2b0d7b3dcb6d')).toBe(false); // bad variant
      expect(validateRoomId('9b1deb4d3b7d4bad9bdd2b0d7b3dcb6d')).toBe(false); // missing hyphens
      expect(validateRoomId('not-a-uuid')).toBe(false);
      expect(validateRoomId('')).toBe(false);
    });

    it('should return false for non-string inputs', () => {
      expect(validateRoomId(null)).toBe(false);
      expect(validateRoomId(undefined)).toBe(false);
      expect(validateRoomId(123)).toBe(false);
    });
  });

  describe('sanitizeMessage', () => {
    it('should trim whitespace', () => {
      expect(sanitizeMessage('   hello   ')).toBe('hello');
    });

    it('should cap message at 1000 characters', () => {
      const longMessage = 'a'.repeat(1200);
      const sanitized = sanitizeMessage(longMessage);
      expect(sanitized.length).toBe(1000);
      expect(sanitized).toBe('a'.repeat(1000));
    });

    it('should escape HTML special characters', () => {
      expect(sanitizeMessage('Hello <script>alert("hack")</script> & greet')).toBe(
        'Hello &lt;script&gt;alert(&quot;hack&quot;)&lt;&#x2F;script&gt; &amp; greet'
      );
    });

    it('should return empty string for non-string inputs', () => {
      expect(sanitizeMessage(null)).toBe('');
      expect(sanitizeMessage(undefined)).toBe('');
      expect(sanitizeMessage(123)).toBe('');
    });
  });
});
