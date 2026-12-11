import { describe, it, expect } from 'vitest';
import { pageItems } from './Pagination';

describe('pageItems', () => {
  it('satu halaman', () => expect(pageItems(1, 1)).toEqual([1]));
  it('awal dengan elipsis ke akhir', () => expect(pageItems(1, 16)).toEqual([1, 2, 'gap-16', 16]));
  it('tengah dengan dua elipsis', () => expect(pageItems(8, 16)).toEqual([1, 'gap-7', 7, 8, 9, 'gap-16', 16]));
  it('celah satu angka diisi, bukan elipsis', () => expect(pageItems(3, 5)).toEqual([1, 2, 3, 4, 5]));
});
