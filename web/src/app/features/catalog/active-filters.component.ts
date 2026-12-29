import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ChipComponent } from '../../shared/ui/chip/chip.component';
import { Facet, FacetKey, ListingState } from './catalog.model';
import { selectedValues } from './listing-query';

export interface FilterRemoval {
  group: FacetKey;
  value: string;
}

interface Chip extends FilterRemoval {
  label: string;
}

/** One removable chip per checked value, in facet order. A value the facets do not list shows its raw token. */
@Component({
  selector: 'astex-active-filters',
  imports: [ChipComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.empty]': '!chips().length' },
  styles: `
    :host {
      display: contents;
    }
    :host(.empty) {
      display: none;
    }
    /* Narrow screens: one scrollable row of chips between the count and the sort. */
    @media (max-width: 760px) {
      :host {
        display: flex;
        flex: 1 0 100%;
        gap: 8px;
        padding-bottom: 4px;
        overflow-x: auto;
      }
      :host(.empty) {
        display: none;
      }
      :host > ::ng-deep astex-chip {
        flex: none;
      }
    }
  `,
  template: `
    @for (chip of chips(); track chip.group + '|' + chip.value) {
      <astex-chip [value]="chip.label" removable (remove)="remove.emit(chip)" />
    }
  `,
})
export class ActiveFiltersComponent {
  readonly facets = input.required<Facet[]>();
  readonly state = input.required<ListingState>();
  readonly remove = output<FilterRemoval>();

  protected readonly chips = computed<Chip[]>(() => {
    const state = this.state();
    const groups: FacetKey[] = this.facets().map((f) => f.key);
    // Selected groups the facets do not list (stale URL values) still get their chips, after the known ones.
    for (const key of [
      'availability',
      'price',
      'brand',
      ...Object.keys(state.attr).map((k) => `attr.${k}`),
    ]) {
      if (!groups.includes(key)) {
        groups.push(key);
      }
    }
    return groups.flatMap((group) => {
      const facet = this.facets().find((f) => f.key === group);
      const position = (v: string): number => {
        const i = facet?.values.findIndex((f) => f.value === v) ?? -1;
        return i < 0 ? Number.MAX_SAFE_INTEGER : i;
      };
      return [...selectedValues(state, group)]
        .sort((a, b) => position(a) - position(b))
        .map((value) => ({
          group,
          value,
          label: facet?.values.find((v) => v.value === value)?.label ?? value,
        }));
    });
  });
}
