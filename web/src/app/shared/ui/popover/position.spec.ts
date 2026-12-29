import { computePopoverPosition } from './position';

const viewport = { width: 1000, height: 800 };

describe('computePopoverPosition', () => {
  it('centres under the anchor, 10 px below it', () => {
    const p = computePopoverPosition({ left: 500, width: 80, bottom: 90 }, 410, viewport);
    expect(p.left).toBe(540 - 205);
    expect(p.top).toBe(100);
    expect(p.pointerX).toBe(205);
    expect(p.maxHeight).toBe(800 - 100 - 12);
  });

  it('clamps to the left gutter and keeps the arrow on the anchor', () => {
    const p = computePopoverPosition({ left: 0, width: 100, bottom: 90 }, 410, viewport);
    expect(p.left).toBe(12);
    expect(p.pointerX).toBe(50 - 12);
  });

  it('clamps to the right gutter', () => {
    const p = computePopoverPosition({ left: 940, width: 60, bottom: 90 }, 410, viewport);
    expect(p.left).toBe(1000 - 410 - 12);
    expect(p.pointerX).toBe(390);
  });

  it('keeps the arrow 20 px from the edges', () => {
    const left = computePopoverPosition({ left: 0, width: 4, bottom: 0 }, 300, viewport);
    expect(left.pointerX).toBe(20);
    const right = computePopoverPosition({ left: 996, width: 4, bottom: 0 }, 300, viewport);
    expect(right.pointerX).toBe(280);
  });

  it('never goes above the gutter and leaves at least 120 px of height', () => {
    const p = computePopoverPosition({ left: 100, width: 50, bottom: -40 }, 300, {
      width: 1000,
      height: 300,
    });
    expect(p.top).toBe(12);
    const short = computePopoverPosition({ left: 100, width: 50, bottom: 250 }, 300, {
      width: 1000,
      height: 300,
    });
    expect(short.maxHeight).toBe(120);
  });
});
