import { DOCUMENT } from '@angular/common';
import {
  ApplicationRef,
  EnvironmentInjector,
  Injectable,
  createComponent,
  inject,
} from '@angular/core';
import { DialogComponent } from '../../../shared/ui/dialog/dialog.component';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirm: string;
}

/** A promise-based confirmation on top of the shared `astex-dialog`: resolves `true` on confirm, `false` otherwise. */
@Injectable({ providedIn: 'root' })
export class EditorConfirmService {
  private readonly injector = inject(EnvironmentInjector);
  private readonly appRef = inject(ApplicationRef);
  private readonly document = inject(DOCUMENT);

  confirm(options: ConfirmOptions): Promise<boolean> {
    return new Promise((resolve) => {
      const host = this.document.createElement('astex-dialog');
      host.setAttribute('data-editor-ui', '');
      this.document.body.append(host);
      const ref = createComponent(DialogComponent, {
        environmentInjector: this.injector,
        hostElement: host,
      });
      ref.setInput('title', options.title);
      ref.setInput('text', options.message);
      ref.setInput('confirmLabel', options.confirm);
      this.appRef.attachView(ref.hostView);

      const finish = (answer: boolean) => {
        resolve(answer);
        // Let the dialog finish closing (and give focus back) before it is removed.
        setTimeout(() => {
          ref.destroy();
          host.remove();
        });
      };
      ref.instance.confirmed.subscribe(() => finish(true));
      ref.instance.cancelled.subscribe(() => finish(false));
      ref.changeDetectorRef.detectChanges();
      ref.instance.open();
    });
  }
}
