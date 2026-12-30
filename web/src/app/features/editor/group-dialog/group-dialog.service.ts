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
import { GroupDialogComponent } from './group-dialog.component';

/** Opens the edit dialog of one registry group, with the values as the server has them right now. */
@Injectable({ providedIn: 'root' })
export class GroupDialogService {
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

  async open(groupId: string): Promise<void> {
    if (this.opening) return;
    this.opening = true;
    try {
      const group = (await firstValueFrom(this.api.registry())).find((g) => g.id === groupId);
      if (!group) return;

      const host = this.document.createElement('astex-group-dialog');
      host.setAttribute('data-editor-ui', '');
      const opener = this.document.activeElement;
      this.document.body.append(host);
      const ref = createComponent(GroupDialogComponent, {
        environmentInjector: this.injector,
        hostElement: host,
      });
      ref.setInput('group', group);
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
        restoreFocus(this.document, opener, `group:${groupId}`);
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
