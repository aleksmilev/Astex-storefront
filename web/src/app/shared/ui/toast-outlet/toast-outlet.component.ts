import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../../core/toast/toast.service';

/** Place once in the shell. The status region exists from the start so screen readers announce new toasts. */
@Component({
  selector: 'astex-toast-outlet',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="region" role="status" aria-live="polite">
      @if (toast.message(); as text) {
        <div class="toast">{{ text }}</div>
      }
    </div>
  `,
  styles: `
    .region {
      position: fixed;
      right: 24px;
      bottom: 24px;
      z-index: 100;
      max-width: calc(100vw - 48px);
    }
    .toast {
      padding: 15px 20px;
      color: #fff;
      background: var(--ink);
      border-left: 5px solid var(--lime);
      border-radius: var(--radius);
      box-shadow: 0 6px 24px #0003;
    }
  `,
})
export class ToastOutletComponent {
  protected readonly toast = inject(ToastService);
}
