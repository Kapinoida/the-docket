/**
 * @jest-environment node
 */
import {
  HERMES_API_KEY_HEADER,
  extractHermesApiKey,
  isValidHermesApiKey,
  timingSafeEqual,
} from '@/lib/hermesAuth';

describe('hermesAuth', () => {
  describe('extractHermesApiKey', () => {
    it('returns null when headers are null', () => {
      expect(extractHermesApiKey(null)).toBeNull();
    });

    it('returns null when header is missing', () => {
      const headers = new Headers();
      expect(extractHermesApiKey(headers)).toBeNull();
    });

    it('returns null when header is empty', () => {
      const headers = new Headers({ [HERMES_API_KEY_HEADER]: '' });
      expect(extractHermesApiKey(headers)).toBeNull();
    });

    it('returns null when header is whitespace-only', () => {
      const headers = new Headers({ [HERMES_API_KEY_HEADER]: '   ' });
      expect(extractHermesApiKey(headers)).toBeNull();
    });

    it('extracts and trims the header value from Headers', () => {
      const headers = new Headers({ [HERMES_API_KEY_HEADER]: '  secret-key  ' });
      expect(extractHermesApiKey(headers)).toBe('secret-key');
    });

    it('extracts from a plain header record', () => {
      const record = { [HERMES_API_KEY_HEADER]: 'my-key' };
      expect(extractHermesApiKey(record)).toBe('my-key');
    });

    it('handles case-insensitive header names in records', () => {
      const record = { 'X-Hermes-Api-Key': 'test' };
      expect(extractHermesApiKey(record)).toBe('test');
    });

    it('returns the first element when header is an array', () => {
      const record = { [HERMES_API_KEY_HEADER]: ['first', 'second'] };
      expect(extractHermesApiKey(record)).toBe('first');
    });
  });

  describe('timingSafeEqual', () => {
    it('returns false when either argument is not a string', () => {
      expect(timingSafeEqual(null as any, 'test')).toBe(false);
      expect(timingSafeEqual('test', undefined as any)).toBe(false);
    });

    it('returns false when either string is empty', () => {
      expect(timingSafeEqual('', 'test')).toBe(false);
      expect(timingSafeEqual('test', '')).toBe(false);
      expect(timingSafeEqual('  ', 'test')).toBe(false);
    });

    it('returns false when lengths differ', () => {
      expect(timingSafeEqual('short', 'longer-string')).toBe(false);
    });

    it('returns true for identical strings', () => {
      expect(timingSafeEqual('secret', 'secret')).toBe(true);
    });

    it('returns false for different strings of the same length', () => {
      expect(timingSafeEqual('secret', 's3cr3t')).toBe(false);
    });

    it('trims whitespace before comparing', () => {
      expect(timingSafeEqual('  secret  ', 'secret')).toBe(true);
    });
  });

  describe('isValidHermesApiKey', () => {
    it('returns false when expected key is undefined', () => {
      const headers = new Headers({ [HERMES_API_KEY_HEADER]: 'some-key' });
      expect(isValidHermesApiKey(headers, undefined)).toBe(false);
    });

    it('returns false when expected key is null', () => {
      const headers = new Headers({ [HERMES_API_KEY_HEADER]: 'some-key' });
      expect(isValidHermesApiKey(headers, null)).toBe(false);
    });

    it('returns false when expected key is empty', () => {
      const headers = new Headers({ [HERMES_API_KEY_HEADER]: 'some-key' });
      expect(isValidHermesApiKey(headers, '')).toBe(false);
    });

    it('returns false when no header is provided', () => {
      const headers = new Headers();
      expect(isValidHermesApiKey(headers, 'expected-key')).toBe(false);
    });

    it('returns false when header does not match', () => {
      const headers = new Headers({ [HERMES_API_KEY_HEADER]: 'wrong-key' });
      expect(isValidHermesApiKey(headers, 'expected-key')).toBe(false);
    });

    it('returns true when header matches exactly', () => {
      const headers = new Headers({ [HERMES_API_KEY_HEADER]: 'correct-key' });
      expect(isValidHermesApiKey(headers, 'correct-key')).toBe(true);
    });

    it('trims header before comparison', () => {
      const headers = new Headers({ [HERMES_API_KEY_HEADER]: '  correct-key  ' });
      expect(isValidHermesApiKey(headers, 'correct-key')).toBe(true);
    });

    it('works with plain header records', () => {
      const record = { [HERMES_API_KEY_HEADER]: 'my-secret' };
      expect(isValidHermesApiKey(record, 'my-secret')).toBe(true);
    });
  });
});
