import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Facet, FacetKey, ListingState } from './catalog.model';
import { selectedValues } from './listing-query';

export interface FilterToggle {
  group: FacetKey;
  value: string;
}

interface RenderedValue {
  value: string;
  label: string;
  count: number;
  checked: boolean;
}

interface RenderedGroup {
  key: FacetKey;
  label: string;
  values: RenderedValue[];
}

/**
 * The filter sidebar (demo `#catalog-filters`). Groups come from the API facets with disjunctive counts. A value
 * renders when it occurs in the unfiltered pool (the API only returns those) or is checked; a checked value the
 * API no longer lists (a stale URL) renders with its raw token and count 0 so it can be unchecked. Groups with
 * nothing to render are omitted.
 */
@Component({
  selector: 'astex-filter-sidebar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    id: 'catalog-filters',
    'aria-label': 'Филтри',
    '[class.filters-open]': 'open()',
    '(keydown.escape)': 'onEscape($event)',
  },
  template: `
    <div class="filter-head">
      <strong>Филтри</strong>
      <button type="button" class="text-button" (click)="clear.emit()">Изчисти</button>
    </div>
    @for (group of groups(); track group.key) {
      <details class="filter-group" open>
        <summary>{{ group.label }}</summary>
        @for (v of group.values; track v.value) {
          <label class="filter-option">
            <input
              type="checkbox"
              [checked]="v.checked"
              (change)="toggle.emit({ group: group.key, value: v.value })"
            />
            <span>{{ v.label }}</span>
            <small>{{ v.count }}</small>
          </label>
        }
      </details>
    }
  `,
  styles: `
    :host {
      display: block;
      flex: 0 0 252px;
      align-self: flex-start;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: var(--radius);
    }
    .filter-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 15px 16px;
      border-bottom: 1px solid var(--line);
    }
    .filter-head strong {
      font-size: 18px;
    }
    .text-button {
      min-height: 44px;
      padding: 0 4px;
      color: var(--accent);
      background: none;
      border: 0;
      font-weight: 700;
    }
    .filter-group {
      padding: 10px 16px;
      border-bottom: 1px solid var(--line);
    }
    .filter-group:last-child {
      border-bottom: 0;
    }
    summary {
      padding: 7px 0;
      font-weight: 700;
      cursor: pointer;
    }
    .filter-option {
      display: grid;
      grid-template-columns: 18px minmax(0, 1fr) auto;
      align-items: center;
      gap: 10px;
      min-height: 44px;
      font-size: 14px;
      cursor: pointer;
    }
    .filter-option input {
      width: 17px;
      height: 17px;
      margin: 0;
      accent-color: var(--accent);
    }
    .filter-option small {
      font-size: 13px;
      color: var(--muted);
    }
    @media (max-width: 1050px) {
      :host {
        flex-basis: 220px;
      }
    }
    /* Mobile: a drawer above the grid, closed until the "Филтри" toggle opens it. */
    @media (max-width: 760px) {
      :host {
        display: none;
        flex: 1 0 100%;
      }
      :host(.filters-open) {
        display: block;
      }
    }
  `,
})
export class FilterSidebarComponent {
  readonly facets = input.required<Facet[]>();
  readonly state = input.required<ListingState>();
  /** The mobile drawer (09.7) binds this to show the sidebar. */
  readonly open = input(false);
  readonly toggle = output<FilterToggle>();
  readonly clear = output<void>();
  /** Escape inside the open drawer. */
  readonly closeRequested = output<void>();

  protected onEscape(event: Event): void {
    if (this.open()) {
      event.stopPropagation();
      this.closeRequested.emit();
    }
  }

  protected readonly groups = computed<RenderedGroup[]>(() => {
    const state = this.state();
    return this.facets()
      .map((facet): RenderedGroup => {
        const selected = selectedValues(state, facet.key);
        const listed = facet.values
          .filter((v) => v.in_pool || selected.includes(v.value))
          .map((v) => ({
            value: v.value,
            label: v.label,
            count: v.count,
            checked: selected.includes(v.value),
          }));
        const missing = selected
          .filter((v) => !facet.values.some((f) => f.value === v))
          .map((v) => ({ value: v, label: v, count: 0, checked: true }));
        return { key: facet.key, label: facet.label, values: [...listed, ...missing] };
      })
      .filter((g) => g.values.length > 0);
  });
}
