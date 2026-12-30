import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { PREVIEW_KEY } from './editor-session.model';

/**
 * Preview mode (an admin looking at the site as customers see it): a small fixed link back to the admin panel.
 * Following it clears the preview flag, so the editor is back on the next storefront visit.
 */
@Component({
  selector: 'astex-admin-preview-link',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<a [href]="href()" (click)="clearPreview()">Админ панел</a>`,
  styles: `
    :host {
      position: fixed;
      left: 12px;
      bottom: 12px;
      z-index: 99;
    }
    a {
      display: block;
      padding: 8px 14px;
      border-radius: 6px;
      background: #181626;
      color: #fff;
      font:
        700 13px system-ui,
        sans-serif;
      opacity: 0.85;
      text-decoration: none;
    }
    a:hover {
      opacity: 1;
    }
    a:focus-visible {
      outline: 3px solid #c8f03c;
      outline-offset: 2px;
    }
    @media print {
      :host {
        display: none;
      }
    }
  `,
})
export class AdminPreviewLinkComponent {
  readonly href = input.required<string>();

  protected clearPreview(): void {
    try {
      sessionStorage.removeItem(PREVIEW_KEY);
    } catch {
      // Storage unavailable: nothing to clear.
    }
  }
}
