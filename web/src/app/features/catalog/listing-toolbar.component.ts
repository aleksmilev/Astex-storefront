import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { SortKey } from './catalog.model';
import { SortSelectComponent } from './sort-select.component';

/** Count line, the slot for the active-filter chips (09.5) and the sort select. */
@Component({
  selector: 'astex-listing-toolbar',
  imports: [SortSelectComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="catalog-toolbar">
      <span class="count" role="status" aria-live="polite" tabindex="-1" #count
        >{{ total() }} от {{ poolTotal() }} продукта</span
      >
      <ng-content />
      <astex-sort-select class="sort" [sort]="sort()" (sortChange)="sortChange.emit($event)" />
    </div>
  `,
  styles: `
    .catalog-toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 14px;
      padding: 8px 16px;
      background: #fff;
      border: 1px solid var(--line);
      border-radius: var(--radius);
    }
    .count {
      outline: none;
    }
    .sort {
      margin-left: auto;
    }
    @media (max-width: 760px) {
      .catalog-toolbar {
        padding: 10px;
      }
      .count {
        flex: 1 0 100%;
      }
      .sort {
        flex: 1 0 100%;
        margin-left: 0;
      }
      .sort ::ng-deep label {
        justify-content: space-between;
      }
    }
    @media (max-width: 400px) {
      .sort,
      .sort ::ng-deep label,
      .sort ::ng-deep select {
        width: 100%;
      }
    }
  `,
})
export class ListingToolbarComponent {
  readonly total = input.required<number>();
  readonly poolTotal = input.required<number>();
  readonly sort = input<SortKey>('rec');
  readonly sortChange = output<SortKey>();

  private readonly sortSelect = viewChild.required(SortSelectComponent);
  private readonly count = viewChild.required<ElementRef<HTMLElement>>('count');

  focusCount(): void {
    this.count().nativeElement.focus();
  }

  focusSort(): void {
    this.sortSelect().focus();
  }
}
