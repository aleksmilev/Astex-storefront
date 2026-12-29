import { pageWindow } from './page-window';

describe('pageWindow', () => {
  it('has no window for a single page', () => {
    expect(pageWindow(1, 1)).toEqual([]);
    expect(pageWindow(1, 0)).toEqual([]);
  });
  it('lists every page of a short range', () => {
    expect(pageWindow(1, 3)).toEqual([1, 2, 3]);
    expect(pageWindow(2, 3)).toEqual([1, 2, 3]);
  });
  it('(5 of 10) → 1 … 4 5 6 … 10', () => {
    expect(pageWindow(5, 10)).toEqual([1, '…', 4, 5, 6, '…', 10]);
  });
  it('(10 of 10) → 1 … 9 10', () => {
    expect(pageWindow(10, 10)).toEqual([1, '…', 9, 10]);
  });
  it('(1 of 10) → 1 2 … 10', () => {
    expect(pageWindow(1, 10)).toEqual([1, 2, '…', 10]);
  });
  it('shows a single missing page instead of a gap', () => {
    expect(pageWindow(4, 10)).toEqual([1, 2, 3, 4, 5, '…', 10]);
    expect(pageWindow(7, 10)).toEqual([1, '…', 6, 7, 8, 9, 10]);
  });
});
