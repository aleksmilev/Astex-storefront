import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';

let nextId = 0;

/**
 * Modal confirmation built on the native `<dialog>`: focus is trapped by the browser, Esc cancels and
 * focus returns to the element that opened it.
 *
 *   <astex-dialog #confirm title="Изтриване" text="Сигурни ли сте?" (confirmed)="remove()" />
 *   <button (click)="confirm.open()">Изтрий</button>
 */
@Component({
  selector: 'astex-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog [attr.aria-labelledby]="titleId" (cancel)="onCancel($event)">
      <form method="dialog" (submit)="$event.preventDefault()">
        <h2 [id]="titleId">{{ title() }}</h2>
        @if (text()) {
          <p>{{ text() }}</p>
        }
        <ng-content />
        <div class="actions">
          <button type="button" class="cancel" (click)="cancel()">{{ cancelLabel() }}</button>
          <button type="button" class="confirm" (click)="confirm()">{{ confirmLabel() }}</button>
        </div>
      </form>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(440px, calc(100vw - 32px));
      padding: 24px;
      color: var(--text);
      border: 1px solid var(--line);
      border-radius: var(--radius);
      box-shadow: 0 12px 40px #18162624;
    }
    dialog::backdrop {
      background: #18162699;
    }
    h2 {
      margin: 0 0 8px;
      font-size: 22px;
      color: var(--ink);
    }
    p {
      margin: 0 0 16px;
      color: var(--muted);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 10px;
      margin-top: 16px;
    }
    button {
      min-height: 44px;
      padding: 10px 18px;
      font-weight: 700;
      font-size: 15px;
      border: 2px solid var(--accent);
      border-radius: var(--radius);
    }
    .confirm {
      color: #fff;
      background: var(--accent);
    }
    .cancel {
      color: var(--accent);
      background: #fff;
    }
  `,
})
export class DialogComponent {
  protected readonly titleId = `astex-dialog-${nextId++}`;
  readonly title = input.required<string>();
  readonly text = input('');
  readonly confirmLabel = input('Потвърди');
  readonly cancelLabel = input('Отказ');

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly document = inject(DOCUMENT);
  private opener: HTMLElement | null = null;

  open(): void {
    this.opener = this.document.activeElement as HTMLElement | null;
    this.dialog().nativeElement.showModal();
  }

  protected confirm(): void {
    this.close();
    this.confirmed.emit();
  }

  protected cancel(): void {
    this.close();
    this.cancelled.emit();
  }

  /** Native Esc: let us close the dialog ourselves so focus restore and the output stay consistent. */
  protected onCancel(event: Event): void {
    event.preventDefault();
    this.cancel();
  }

  private close(): void {
    this.dialog().nativeElement.close();
    this.opener?.focus();
    this.opener = null;
  }
}
