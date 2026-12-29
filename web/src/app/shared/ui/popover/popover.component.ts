import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { isBrowser } from '../../../core/platform';
import { IconComponent } from '../icon/icon.component';
import { computePopoverPosition } from './position';

let nextId = 0;

/**
 * Anchored, non-modal popover for the header previews (cart, favorites, account).
 * Hand-rolled instead of the Angular CDK: the CDK is not a dependency, and the behaviour needed here
 * (centred under the anchor, 12 px gutter, pointer arrow, follow scroll/resize) is small and specific.
 *
 * The parent owns the state: bind `[open]` and handle `(closed)`. The popover:
 * - sets `aria-expanded` on the anchor and focuses the dialog (preventScroll) when it opens;
 * - closes on Esc and the "×" button (focus returns to the anchor), and on an outside click (focus stays);
 * - repositions on resize/scroll and closes when the anchor scrolls out of view.
 * The anchor's own click handler toggles `open`. Ctrl/Meta/Shift/Alt-clicks on an anchor link must follow the
 * link: the consumer returns early for those, like demo/prototype.js line 205.
 */
@Component({
  selector: 'astex-popover',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (open()) {
      <section
        #dialog
        class="popover"
        [attr.id]="dialogId()"
        role="dialog"
        aria-modal="false"
        tabindex="-1"
        [attr.aria-labelledby]="titleId"
        [style.width]="'min(' + width() + 'px, calc(100vw - 24px))'"
      >
        <div class="pointer" aria-hidden="true"></div>
        <div class="surface">
          <div class="head">
            <span class="symbol" aria-hidden="true"
              ><astex-icon [name]="icon()" [size]="24"
            /></span>
            <div class="heading">
              <h2 [id]="titleId">{{ title() }}</h2>
              @if (subtitle()) {
                <p>{{ subtitle() }}</p>
              }
            </div>
            <button class="close" type="button" aria-label="Затвори" (click)="close(true)">
              ×
            </button>
          </div>
          <div class="body"><ng-content /></div>
        </div>
      </section>
    }
  `,
  styles: `
    .popover {
      position: fixed;
      z-index: 90;
      color: var(--ink);
      font-size: 15px;
      line-height: 1.4;
      outline: none;
    }
    .pointer {
      position: absolute;
      z-index: 2;
      top: -7px;
      left: var(--pointer-x, 50%);
      width: 14px;
      height: 14px;
      background: #f7f5ff;
      border-top: 1px solid #dcd7f1;
      border-left: 1px solid #dcd7f1;
      transform: translateX(-50%) rotate(45deg);
      pointer-events: none;
    }
    .surface {
      max-height: var(--quick-max, 80vh);
      overflow-y: auto;
      overscroll-behavior: contain;
      background: #fff;
      border: 1px solid #dcd7f1;
      border-radius: 12px;
      box-shadow:
        0 12px 40px #18162624,
        0 3px 8px #1816260c;
      scrollbar-width: thin;
    }
    .head {
      position: sticky;
      top: 0;
      z-index: 1;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 16px 18px;
      background: #f7f5ff;
      border-bottom: 1px solid #ebe6fb;
    }
    .symbol {
      display: grid;
      place-items: center;
      flex: none;
      width: 44px;
      height: 44px;
      color: var(--accent);
      background: #fff;
      border: 1px solid #e1dafa;
      border-radius: 10px;
    }
    .heading {
      flex: 1;
      min-width: 0;
    }
    h2 {
      margin: 0;
      font-family: var(--font-body);
      font-size: 19px;
      line-height: 1.2;
      font-weight: 800;
    }
    p {
      margin: 3px 0 0;
      font-size: 13px;
      color: var(--muted);
    }
    .close {
      display: grid;
      place-items: center;
      flex: none;
      width: 32px;
      height: 32px;
      padding: 0;
      font-size: 23px;
      color: var(--muted);
      background: transparent;
      border: 0;
      border-radius: var(--radius-pop);
    }
    .close:hover {
      color: var(--accent);
      background: #e8e4f7;
    }
  `,
})
export class PopoverComponent {
  /** The element the popover hangs under (a header button or link). */
  readonly anchor = input.required<HTMLElement | null>();
  readonly open = input(false);
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly icon = input('cart');
  /** Desktop width in px; capped at the viewport minus a 12 px gutter. */
  readonly width = input(410);
  /** `id` of the dialog element (the anchor's `aria-controls` points at it). */
  readonly dialogId = input<string | null>(null);
  /** Clicks on elements matching this selector never count as "outside" (e.g. the other header actions). */
  readonly keepOpenFor = input<string | null>(null);

  /** Emits when the popover wants to close. The parent sets `open` to false. */
  readonly closed = output<{ restoreFocus: boolean }>();

  protected readonly titleId = `astex-popover-${nextId++}`;

  private readonly dialog = viewChild<ElementRef<HTMLElement>>('dialog');
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly browser = isBrowser();

  constructor() {
    effect((onCleanup) => {
      const anchor = this.anchor();
      if (!this.browser || !this.open() || !anchor) return;

      const view = this.document.defaultView!;
      anchor.setAttribute('aria-expanded', 'true');

      const reposition = () => this.position();
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          this.close(true);
        }
      };
      const onClick = (e: MouseEvent) => {
        const target = e.target as Node;
        const keep = this.keepOpenFor();
        if (keep && (target as Element).closest?.(keep)) return;
        if (!this.dialog()?.nativeElement.contains(target) && !anchor.contains(target))
          this.close(false);
      };

      this.document.addEventListener('keydown', onKey);
      this.document.addEventListener('click', onClick);
      view.addEventListener('resize', reposition);
      view.addEventListener('scroll', reposition, true);

      afterNextRender(
        () => {
          this.position();
          this.dialog()?.nativeElement.focus({ preventScroll: true });
        },
        { injector: this.injector },
      );

      onCleanup(() => {
        anchor.setAttribute('aria-expanded', 'false');
        this.document.removeEventListener('keydown', onKey);
        this.document.removeEventListener('click', onClick);
        view.removeEventListener('resize', reposition);
        view.removeEventListener('scroll', reposition, true);
      });
    });
  }

  protected close(restoreFocus: boolean): void {
    if (restoreFocus) this.anchor()?.focus();
    this.closed.emit({ restoreFocus });
  }

  /** Centred under the anchor, clamped to a 12 px gutter; closes when the anchor is scrolled out of view. */
  private position(): void {
    const el = this.dialog()?.nativeElement;
    const anchor = this.anchor();
    if (!el || !anchor) return;

    const r = anchor.getBoundingClientRect();
    const view = this.document.defaultView!;
    if (r.bottom < 0 || r.top > view.innerHeight) {
      this.close(false);
      return;
    }

    const pos = computePopoverPosition(r, el.offsetWidth, {
      width: this.document.documentElement.clientWidth,
      height: view.innerHeight,
    });
    el.style.left = `${pos.left}px`;
    el.style.top = `${pos.top}px`;
    el.style.setProperty('--pointer-x', `${pos.pointerX}px`);
    el.style.setProperty('--quick-max', `${pos.maxHeight}px`);
  }
}
