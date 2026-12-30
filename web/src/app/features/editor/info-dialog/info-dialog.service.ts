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

  async open(slug: string): Promise<void> {
    if (this.opening) return;
    this.opening = true;
    try {
      const page = await firstValueFrom(this.api.infoPage(slug));
      const host = this.document.createElement('astex-info-dialog');
      host.setAttribute('data-editor-ui', '');
      this.document.body.append(host);
      const ref = createComponent(InfoDialogComponent, {
        environmentInjector: this.injector,
        hostElement: host,
      });
      ref.setInput('page', page);
      ref.instance.init();
      this.appRef.attachView(ref.hostView);
      ref.instance.closed.subscribe(() =>
        setTimeout(() => {
          ref.destroy();
          host.remove();
        }),
      );
      ref.changeDetectorRef.detectChanges();
      ref.instance.open();
    } catch (e) {
      this.toast.show((e as ApiError).message);
    } finally {
      this.opening = false;
    }
  }
}
