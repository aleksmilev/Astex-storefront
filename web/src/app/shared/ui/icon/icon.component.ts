import { ChangeDetectionStrategy, Component, computed, input, isDevMode } from '@angular/core';
import { ICONS, IconDef, IconName } from './icons';

/** Inline-SVG stroke icon: `<astex-icon name="cart" [size]="20" />`. Decorative (aria-hidden). */
@Component({
  selector: 'astex-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: inline-flex; flex: none' },
  template: `
    @if (def(); as d) {
      <svg
        class="i"
        [attr.viewBox]="d.viewBox ?? '0 0 24 24'"
        [style.width.px]="width()"
        [style.height.px]="height()"
        [style.stroke-width]="d.strokeWidth ?? null"
        aria-hidden="true"
        focusable="false"
      >
        @for (path of d.paths; track $index) {
          <path [attr.d]="path" />
        }
      </svg>
    }
  `,
})
export class IconComponent {
  readonly name = input.required<IconName | (string & {})>();
  readonly size = input(20);
  /** Override for non-square icons (the logo prompt is 30 x 26). */
  readonly widthPx = input<number | undefined>(undefined, { alias: 'width' });
  readonly heightPx = input<number | undefined>(undefined, { alias: 'height' });

  protected readonly width = computed(() => this.widthPx() ?? this.size());
  protected readonly height = computed(() => this.heightPx() ?? this.size());

  protected readonly def = computed<IconDef | null>(() => {
    const def = (ICONS as Record<string, IconDef>)[this.name()];
    if (!def && isDevMode()) {
      console.warn(`[astex-icon] Unknown icon "${this.name()}"`);
    }
    return def ?? null;
  });
}
