import { DOCUMENT } from '@angular/common';
import {
  ApplicationRef,
  EnvironmentInjector,
  Injectable,
  createComponent,
  inject,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../../../core/api/api.service';
import { ToastService } from '../../../core/toast/toast.service';
import { restoreFocus } from '../ui/restore-focus';
import { EditorApi } from '../editor-api.service';
import { InfoDialogComponent } from './info-dialog.component';

/** Opens the edit dialog of an info page, loaded raw (placeholders such as `{{phone}}` kept). */
@Injectable({ providedIn: 'root' })
export class InfoDialogService {
  private readonly api = inject(EditorApi);
  private readonly injector = inject(EnvironmentInjector);
  private readonly appRef = inject(ApplicationRef);
  private readonly document = inject(DOCUMENT);
  private readonly toast = inject(ToastService);
  private opening = false;
  private readonly open_ = new Set<() => void>();

  /** Removes every open dialog (the admin session ended). */
  closeAll(): void {
    [...this.open_].forEach((close) => close());
  }

  async open(slug: string): Promise<void> {
    if (this.opening) return;
    this.opening = true;
    try {
      const page = await firstValueFrom(this.api.infoPage(slug));
      const host = this.document.createElement('astex-info-dialog');
      host.setAttribute('data-editor-ui', '');
      const opener = this.document.activeElement;
      this.document.body.append(host);
      const ref = createComponent(InfoDialogComponent, {
        environmentInjector: this.injector,
        hostElement: host,
      });
      ref.setInput('page', page);
      ref.instance.init();
      this.appRef.attachView(ref.hostView);
      const remove = () => {
        this.open_.delete(remove);
        ref.destroy();
        host.remove();
      };
      this.open_.add(remove);
      ref.instance.closed.subscribe(() => {
        setTimeout(remove);
        restoreFocus(this.document, opener, `info:${slug}`);
      });
      ref.changeDetectorRef.detectChanges();
      ref.instance.open();
    } catch (e) {
      this.toast.show((e as ApiError).message);
    } finally {
      this.opening = false;
    }
  }
}
