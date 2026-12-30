import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { EditorConfirmService } from './editor-confirm.service';

let nextId = 0;

/**
 * The frame of every editor dialog (demo `modal()`): native `<dialog>` with a title, a close button, a body slot,
 * an error line, an optional footer slot and «Отказ» / save buttons. Closing by ×, «Отказ», Esc or the backdrop asks
 * «Отхвърляне на промените» when `dirty` is set. Focus returns to the pencil that opened it.
 */
@Component({
  selector: 'astex-editor-dialog',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialog
      [class.wide]="wide()"
      [attr.aria-labelledby]="titleId"
      (cancel)="$event.preventDefault(); request()"
      (click)="onBackdrop($event)"
    >
      <form novalidate (submit)="submit($event)">
        <div class="head">
          <h2 [id]="titleId" tabindex="-1" #heading>{{ title() }}</h2>
          <button type="button" class="icon" aria-label="Затвори" (click)="request()">
            <astex-icon name="close" [size]="18" />
          </button>
        </div>
        <div class="body"><ng-content /></div>
        <p class="error" role="alert">{{ error() }}</p>
        <div class="foot">
          <ng-content select="[editorFoot]" />
          <span class="grow"></span>
          <button type="button" class="secondary" (click)="request()">Отказ</button>
          <button type="submit" class="primary" [disabled]="busy() || locked()">
            <astex-icon name="check" [size]="16" />{{ saveLabel() }}{{ busy() ? ' …' : '' }}
          </button>
        </div>
      </form>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(560px, calc(100vw - 24px));
      max-height: calc(100vh - 24px);
      padding: 0;
      color: var(--text, #1a2433);
      border: 1px solid var(--line, #dce1e8);
      border-radius: 8px;
      box-shadow: 0 12px 40px #18162640;
      font-family: var(--font-body, system-ui, sans-serif);
    }
    dialog.wide {
      width: min(860px, calc(100vw - 24px));
    }
    dialog::backdrop {
      background: #18162699;
    }
    form {
      display: flex;
      flex-direction: column;
      max-height: calc(100vh - 26px);
    }
    .head {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      padding: 18px 20px 8px;
    }
    h2 {
      margin: 0;
      font-size: 22px;
      color: var(--ink, #191826);
    }
    h2:focus {
      outline: none;
    }
    .body {
      flex: 1;
      overflow: auto;
      padding: 8px 20px;
    }
    .error {
      min-height: 0;
      margin: 0;
      padding: 0 20px;
      font-weight: 600;
      color: var(--danger, #9e2536);
    }
    .error:not(:empty) {
      padding-top: 8px;
    }
    .foot {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      padding: 14px 20px 18px;
    }
    .grow {
      flex: 1;
    }
    button {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      min-height: 44px;
      padding: 0 16px;
      border: 1px solid var(--ink, #191826);
      border-radius: 6px;
      background: #fff;
      color: var(--ink, #191826);
      font: 700 14px var(--font-body, system-ui, sans-serif);
      cursor: pointer;
    }
    button.primary {
      background: var(--ink, #191826);
      color: #fff;
    }
    button.secondary {
      border-color: #b9c1cd;
    }
    button:disabled {
      opacity: 0.55;
      cursor: not-allowed;
    }
    button.icon {
      width: 44px;
      padding: 0;
      justify-content: center;
      border-color: #b9c1cd;
    }
    button:focus-visible {
      outline: 3px solid #937ff2;
      outline-offset: 3px;
    }
  `,
})
export class EditorDialogComponent {
  protected readonly titleId = `astex-editor-dialog-${nextId++}`;
  readonly title = input.required<string>();
  readonly wide = input(false);
  readonly saveLabel = input('Запази промените');
  /** Unsaved changes: closing asks first. */
  readonly dirty = input(false);
  readonly busy = input(false);
  /** Disables the save button (an upload is running). */
  readonly locked = input(false);
  readonly error = input('');

  readonly save = output<void>();
  readonly closed = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  private readonly confirmService = inject(EditorConfirmService);
  private done = false;

  open(): void {
    this.dialog().nativeElement.showModal();
    this.heading().nativeElement.focus();
  }

  /** Closes without asking (after a save or reset). */
  close(): void {
    if (this.done) return;
    this.done = true;
    this.dialog().nativeElement.close();
    this.closed.emit();
  }

  /** The user wants out: confirm first when there are unsaved changes. */
  async request(): Promise<void> {
    if (this.busy()) return;
    if (
      !this.dirty() ||
      (await this.confirmService.confirm({
        title: 'Отхвърляне на промените',
        message: 'Имате незапазени промени. Искате ли да ги отхвърлите?',
        confirm: 'Отхвърли',
      }))
    ) {
      this.close();
    }
  }

  protected submit(event: Event): void {
    event.preventDefault();
    if (!this.busy()) this.save.emit();
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) {
      void this.request();
    }
  }
}
