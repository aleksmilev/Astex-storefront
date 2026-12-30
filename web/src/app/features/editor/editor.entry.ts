import { DOCUMENT } from '@angular/common';
import { ApplicationRef, EnvironmentInjector, createComponent } from '@angular/core';
import { EditorHandle, EditorSession } from '../../core/editor/editor-session.model';
import { firstValueFrom } from 'rxjs';
import { EditorApi } from './editor-api.service';
import { EditorStylesComponent } from './editor-styles.component';
import { GroupDialogService } from './group-dialog/group-dialog.service';
import { InfoDialogService } from './info-dialog/info-dialog.service';
import { PencilDecoratorService } from './pencil-decorator.service';
import { EditorToolbarComponent } from './toolbar/editor-toolbar.component';

/**
 * Entry of the lazy editor chunk, loaded only for a signed-in admin outside preview mode.
 * Adds the toolbar above the storefront and the `admin-view` class on `<html>`.
 */
export async function mountEditor(
  injector: EnvironmentInjector,
  session: EditorSession,
): Promise<EditorHandle> {
  const document = injector.get(DOCUMENT);
  const appRef = injector.get(ApplicationRef);

  const styles = createComponent(EditorStylesComponent, { environmentInjector: injector });
  appRef.attachView(styles.hostView);

  const host = document.createElement('astex-editor-toolbar');
  host.setAttribute('data-editor-ui', '');
  document.body.prepend(host);
  const toolbar = createComponent(EditorToolbarComponent, {
    environmentInjector: injector,
    hostElement: host,
  });
  toolbar.setInput('session', session);
  appRef.attachView(toolbar.hostView);
  document.documentElement.classList.add('admin-view');

  // The pencils appear once the registry has loaded; the toolbar does not wait for it.
  const decorator = injector.get(PencilDecoratorService);
  const groupDialog = injector.get(GroupDialogService);
  const infoDialog = injector.get(InfoDialogService);
  let destroyed = false;
  firstValueFrom(injector.get(EditorApi).registry()).then(
    (groups) => {
      if (!destroyed) {
        decorator.start(groups, session, {
          openGroup: (id) => void groupDialog.open(id),
          openInfo: (slug) => void infoDialog.open(slug),
          navigate: (url) => document.defaultView?.location.assign(url),
        });
      }
    },
    () => {
      // No registry (session lost or API down): the toolbar still works, there are just no pencils.
    },
  );

  return {
    destroy() {
      destroyed = true;
      groupDialog.closeAll();
      infoDialog.closeAll();
      decorator.stop();
      toolbar.destroy();
      styles.destroy();
      host.remove();
      document.documentElement.classList.remove('admin-view');
      document.documentElement.style.removeProperty('--admin-toolbar-h');
    },
  };
}
