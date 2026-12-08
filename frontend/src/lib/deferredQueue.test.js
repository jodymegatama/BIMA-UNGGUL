import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { createDeferredQueue } from './deferredQueue';

describe('createDeferredQueue', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('commit setelah delay, sekali saja walau dijadwalkan dua kali', () => {
    const commit = vi.fn();
    const q = createDeferredQueue({ delay: 5000, commit });
    q.schedule(1);
    q.schedule(1);
    vi.advanceTimersByTime(4999);
    expect(commit).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit).toHaveBeenCalledWith(1);
    expect(q.has(1)).toBe(false);
  });

  it('cancel sebelum delay → tidak pernah commit', () => {
    const commit = vi.fn();
    const q = createDeferredQueue({ delay: 5000, commit });
    q.schedule(7);
    expect(q.cancel(7)).toBe(true);
    vi.advanceTimersByTime(10000);
    expect(commit).not.toHaveBeenCalled();
    expect(q.cancel(7)).toBe(false);
  });

  it('flush commit semua yang tertunda sekarang, tanpa commit ganda', () => {
    const commit = vi.fn();
    const q = createDeferredQueue({ delay: 5000, commit });
    q.schedule(1);
    q.schedule(2);
    q.flush();
    expect(commit.mock.calls.map((c) => c[0])).toEqual([1, 2]);
    vi.advanceTimersByTime(10000);
    expect(commit).toHaveBeenCalledTimes(2);
  });
});
