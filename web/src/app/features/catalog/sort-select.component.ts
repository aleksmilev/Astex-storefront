import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { SortKey } from './catalog.model';

/** "Подреди по" select. Chips move focus here after they remove a filter (`focus()`). */
@Component({
  selector: 'astex-sort-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label>
      Подреди по
      <select #select (change)="sortChange.emit($any(select.value))">
        @for (o of options; track o.value) {
          <option [value]="o.value" [selected]="o.value === sort()">{{ o.label }}</option>
        }
      </select>
    </label>
  `,
  styles: `
    label {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 14px;
      color: var(--muted);
    }
    select {
      height: 44px;
      max-width: 100%;
      padding: 0 12px;
      color: var(--text);
      background: #fff;
      border: 1px solid #c5ccd8;
      border-radius: var(--radius);
      font-size: 15px;
    }
  `,
})
export class SortSelectComponent {
  readonly sort = input<SortKey>('rec');
  readonly sortChange = output<SortKey>();

  protected readonly options: { value: SortKey; label: string }[] = [
    { value: 'rec', label: 'Препоръчани' },
    { value: 'price_asc', label: 'Цена: от ниска към висока' },
    { value: 'price_desc', label: 'Цена: от висока към ниска' },
  ];

  private readonly select = viewChild.required<ElementRef<HTMLSelectElement>>('select');

  focus(): void {
    this.select().nativeElement.focus();
  }
}
