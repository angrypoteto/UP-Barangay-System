import { beforeEach, describe, expect, it, vi } from 'vitest';
import { rateLimit } from './rateLimit';

/** Each test uses a fresh key so the shared module state cannot leak between them. */
let counter = 0;
function key() {
  return `test-key-${counter++}`;
}

describe('rateLimit', () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  it('allows requests up to the limit', () => {
    const k = key();
    for (let i = 0; i < 5; i++) {
      expect(rateLimit(k, 5, 60_000).allowed).toBe(true);
    }
  });

  it('blocks the request that exceeds the limit', () => {
    const k = key();
    for (let i = 0; i < 3; i++) rateLimit(k, 3, 60_000);

    const blocked = rateLimit(k, 3, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('counts each key separately, so one user cannot exhaust another', () => {
    const a = key();
    const b = key();

    for (let i = 0; i < 3; i++) rateLimit(a, 3, 60_000);
    expect(rateLimit(a, 3, 60_000).allowed).toBe(false);

    // b is untouched by a's traffic.
    expect(rateLimit(b, 3, 60_000).allowed).toBe(true);
  });

  it('reports remaining budget', () => {
    const k = key();
    expect(rateLimit(k, 3, 60_000).remaining).toBe(2);
    expect(rateLimit(k, 3, 60_000).remaining).toBe(1);
    expect(rateLimit(k, 3, 60_000).remaining).toBe(0);
  });

  it('opens a fresh window once the old one expires', () => {
    vi.useFakeTimers();
    const k = key();

    for (let i = 0; i < 2; i++) rateLimit(k, 2, 1_000);
    expect(rateLimit(k, 2, 1_000).allowed).toBe(false);

    vi.advanceTimersByTime(1_500);
    expect(rateLimit(k, 2, 1_000).allowed).toBe(true);
  });
});
