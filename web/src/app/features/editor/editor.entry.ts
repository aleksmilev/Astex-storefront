import { DOCUMENT } from '@angular/common';
import { ApplicationRef, EnvironmentInjector, createComponent } from '@angular/core';
import { EditorHandle, EditorSession } from '../../core/editor/editor-session.model';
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

  const host = document.createElement('astex-editor-toolbar');
  document.body.prepend(host);
  const toolbar = createComponent(EditorToolbarComponent, {
    environmentInjector: injector,
    hostElement: host,
  });
  toolbar.setInput('session', session);
  appRef.attachView(toolbar.hostView);
  document.documentElement.classList.add('admin-view');

  return {
    destroy() {
      toolbar.destroy();
      host.remove();
      document.documentElement.classList.remove('admin-view');
      document.documentElement.style.removeProperty('--admin-toolbar-h');
    },
  };
}
