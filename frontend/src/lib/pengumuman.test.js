import { describe, it, expect } from 'vitest';
import { sudahDibaca, tandaiDibaca } from './pengumuman';

describe('pengumuman', () => {
  it('status dibaca tersimpan per akun dan per pengumuman', () => {
    expect(sudahDibaca(1, 7)).toBe(false);
    tandaiDibaca(1, 7);
    expect(sudahDibaca(1, 7)).toBe(true);
    expect(sudahDibaca(2, 7)).toBe(false);
    expect(sudahDibaca(1, 8)).toBe(false);
  });
});
