export interface AnchorRect {
  left: number;
  width: number;
  bottom: number;
}

export interface PopoverViewport {
  /** `documentElement.clientWidth` (without the scrollbar). */
  width: number;
  height: number;
}

export interface PopoverPosition {
  left: number;
  top: number;
  /** CSS `--pointer-x`: where the arrow sits inside the popover. */
  pointerX: number;
  /** CSS `--quick-max`: the most height the popover surface may take. */
  maxHeight: number;
}

export const POPOVER_GUTTER = 12;

/**
 * Centred under the anchor, kept inside a 12 px gutter, 10 px below the anchor (demo `positionPreview`).
 * The arrow points at the anchor centre but stays 20 px from either popover edge.
 */
export function computePopoverPosition(
  anchor: AnchorRect,
  popoverWidth: number,
  viewport: PopoverViewport,
): PopoverPosition {
  const center = anchor.left + anchor.width / 2;
  const left = Math.max(
    POPOVER_GUTTER,
    Math.min(center - popoverWidth / 2, viewport.width - popoverWidth - POPOVER_GUTTER),
  );
  const top = Math.max(POPOVER_GUTTER, anchor.bottom + 10);
  return {
    left,
    top,
    pointerX: Math.max(20, Math.min(popoverWidth - 20, center - left)),
    maxHeight: Math.max(120, viewport.height - top - POPOVER_GUTTER),
  };
}
