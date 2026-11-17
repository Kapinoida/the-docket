import {
  extractHermesApiKey,
  isValidHermesApiKey,
  timingSafeEqual,
} from '@/lib/hermesAuth';

describe('extractHermesApiKey', () => {
  it('returns null for missing headers', () => {
    expect(extractHermesApiKey(null)).toBeNull();
    expect(extractHermesApiKey(undefined)).toBeNull();
    expect(extractHermesApiKey({})).toBeNull();
  });

  it('returns null for empty or non-string headers', () => {
    expect(extractHermesApiKey({ 'x-hermes-api-key': '' })).toBeNull();
    expect(extractHermesApiKey({ 'x-hermes-api-key': '   ' })).toBeNull();
    expect(extractHermesApiKey({ 'x-hermes-api-key': [] })).toBeNull();
    expect(extractHermesApiKey({ 'x-hermes-api-key': 42 as any })).toBeNull();
  });

  it('returns the key from a plain header record', () => {
    expect(extractHermesApiKey({ 'x-hermes-api-key': 'abc' })).toBe('abc');
  });

  it('is case-insensitive for header names', () => {
    expect(extractHermesApiKey({ 'X-Hermes-API-Key': 'abc' })).toBe('abc');
  });

  it('trims whitespace', () => {
    expect(extractHermesApiKey({ 'x-hermes-api-key': '  abc  ' })).toBe('abc');
  });

  it('reads from Headers.get()', () => {
    const h = new Headers();
    h.set('x-hermes-api-key', 'test-key');
    expect(extractHermesApiKey(h)).toBe('test-key');
  });

  it('handles array header values by taking the first element', () => {
    expect(extractHermesApiKey({ 'x-hermes-api-key': ['first', 'second'] })).toBe('first');
  });
});

describe('timingSafeEqual', () => {
  it('returns true for identical strings', () => {
    expect(timingSafeEqual('abc', 'abc')).toBe(true);
  });

  it('returns false for different strings', () => {
    expect(timingSafeEqual('abc', 'xyz')).toBe(false);
  });

  it('returns false for different lengths', () => {
    expect(timingSafeEqual('abc', 'abcd')).toBe(false);
  });

  it('returns false for empty strings', () => {
    expect(timingSafeEqual('', '')).toBe(false);
    expect(timingSafeEqual('a', '')).toBe(false);
  });

  it('returns false for non-string inputs', () => {
    expect(timingSafeEqual(null as any, 'a')).toBe(false);
    expect(timingSafeEqual('a', undefined as any)).toBe(false);
  });

  it('trims whitespace before comparison', () => {
    expect(timingSafeEqual('  abc  ', 'abc')).toBe(true);
  });
});

describe('isValidHermesApiKey', () => {
  it('returns false when no expected key is configured', () => {
    expect(isValidHermesApiKey({ 'x-hermes-api-key': 'abc' }, undefined)).toBe(false);
    expect(isValidHermesApiKey({ 'x-hermes-api-key': 'abc' }, '')).toBe(false);
  });

  it('returns false when no header is provided', () => {
    expect(isValidHermesApiKey(null, 'abc')).toBe(false);
    expect(isValidHermesApiKey({}, 'abc')).toBe(false);
  });

  it('returns true when keys match', () => {
    expect(isValidHermesApiKey({ 'x-hermes-api-key': 'test-key' }, 'test-key')).toBe(true);
  });

  it('returns false when keys do not match', () => {
    expect(isValidHermesApiKey({ 'x-hermes-api-key': 'wrong' }, 'test-key')).toBe(false);
  });
});
