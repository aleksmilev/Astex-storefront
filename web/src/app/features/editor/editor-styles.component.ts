import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';

/**
 * The editor's global CSS (pencils on storefront elements, which are created outside any component).
 * Not encapsulated, and only present while this component lives, so visitors never get these styles.
 */
@Component({
  selector: 'astex-editor-styles',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: '',
  styles: `
    .admin-edit-host {
      position: relative;
    }
    .admin-edit-host:hover {
      outline: 2px dashed #937ff2;
      outline-offset: -2px;
    }
    .admin-overlay {
      position: absolute;
      top: 8px;
      right: 8px;
      z-index: 30;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 32px;
      height: 32px;
      padding: 0;
      border: 1px solid #181626;
      border-radius: 4px;
      background: #fff;
      color: #181626;
      box-shadow: 0 2px 6px #0003;
      cursor: pointer;
    }
    .admin-overlay:hover {
      background: #c8f03c;
    }
    .admin-overlay:focus-visible {
      outline: 3px solid #937ff2;
      outline-offset: 3px;
    }
    .admin-overlay svg {
      width: 16px;
      height: 16px;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.9;
      stroke-linecap: round;
      stroke-linejoin: round;
      pointer-events: none;
    }
    .admin-overlay.inline {
      position: static;
      margin-left: 12px;
      vertical-align: middle;
    }
    .admin-overlay.card {
      top: auto;
      right: auto;
      bottom: 8px;
      left: 8px;
    }
    @media print {
      .admin-overlay {
        display: none !important;
      }
      .admin-edit-host {
        outline: none !important;
      }
    }
  `,
})
export class EditorStylesComponent {}
