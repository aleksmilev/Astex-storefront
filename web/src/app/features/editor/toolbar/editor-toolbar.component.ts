import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../../core/api/api.service';
import { EditorSession } from '../../../core/editor/editor-session.model';
import { IconComponent } from '../../../shared/ui/icon/icon.component';

/**
 * The admin toolbar above the storefront (demo `toolbar()`): brand, «Потребителски изглед», «Управление»,
 * «Парола», «Изход» and, on a product page, «Редактирай продукта». It sets `--admin-toolbar-h` on `<html>` so
 * sticky storefront parts can sit below it.
 */
@Component({
  selector: 'astex-editor-toolbar',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="inner">
      <a class="brand" [href]="session().urls.panel">
        <astex-icon name="shield" [size]="20" />Административен панел
      </a>
      <nav aria-label="Административна навигация">
        <a href="/?preview=1">Потребителски изглед</a>
        <a class="pill" [href]="session().urls.panel">Управление</a>
        <a [href]="session().urls.account">Парола</a>
        <button type="button" class="linklike" (click)="logout()">Изход</button>
      </nav>
      @if (productEditUrl(); as url) {
        <a class="edit-product" [href]="url">
          <astex-icon name="pencil" [size]="16" />Редактирай продукта
        </a>
      }
    </div>
  `,
  styles: `
    :host {
      position: sticky;
      top: 0;
      z-index: 60;
      display: block;
      min-height: 48px;
      background: #181626;
      color: #fff;
      font:
        600 14px/1.3 'Sofia Sans',
        system-ui,
        sans-serif;
    }
    .inner {
      max-width: var(--container, 1368px);
      min-height: 48px;
      margin: 0 auto;
      padding: 0 20px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 4px 20px;
    }
    nav {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 8px;
    }
    a,
    .linklike {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      padding: 0 12px;
      border: 0;
      border-radius: 6px;
      background: none;
      color: #fff;
      font: inherit;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
    }
    .brand {
      padding: 0;
      font-weight: 800;
    }
    a:hover,
    .linklike:hover {
      background: #ffffff1f;
    }
    .pill {
      background: #c8f03c;
      color: #181626;
    }
    .pill:hover {
      background: #d6f566;
    }
    .edit-product {
      border: 1px solid #ffffff59;
    }
    a:focus-visible,
    .linklike:focus-visible {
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
export class EditorToolbarComponent {
  readonly session = input.required<EditorSession>();

  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** The id of the product on screen, read from the product page's `data-cms-product` root. */
  private readonly productId = signal<string | null>(null);
  protected readonly productEditUrl = computed(() => {
    const id = this.productId();
    return id ? this.session().urls.product_edit.replace('{id}', id) : null;
  });

  constructor() {
    const refresh = () => this.productId.set(this.findProductId());
    const sub = this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        // The routed page is rendered right after NavigationEnd.
        setTimeout(refresh);
      }
    });
    const onResize = () => this.publishHeight();
    this.document.defaultView?.addEventListener('resize', onResize);
    inject(DestroyRef).onDestroy(() => {
      sub.unsubscribe();
      this.document.defaultView?.removeEventListener('resize', onResize);
    });
    afterNextRender(() => {
      refresh();
      this.publishHeight();
    });
  }

  protected async logout(): Promise<void> {
    try {
      await firstValueFrom(this.api.post(this.session().urls.logout));
    } finally {
      this.document.defaultView?.location.reload();
    }
  }

  private findProductId(): string | null {
    const root = this.document.querySelector('[data-cms-product][data-product-id]');
    return root?.getAttribute('data-product-id') ?? null;
  }

  private publishHeight(): void {
    this.document.documentElement.style.setProperty(
      '--admin-toolbar-h',
      `${this.host.nativeElement.offsetHeight}px`,
    );
  }
}
