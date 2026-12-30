import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, Renderer2, RendererFactory2, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import { EditorSession } from '../../core/editor/editor-session.model';
import { PageKeyService } from '../../core/page-key';
import { ICONS } from '../../shared/ui/icon/icons';
import { RegistryGroup } from './editor-registry.model';

/** What a pencil does when it is clicked; the dialogs (15.5, 15.6) provide the first two. */
export interface PencilActions {
  openGroup(groupId: string): void;
  openInfo(slug: string): void;
  navigate(url: string): void;
}

interface Spec {
  host: HTMLElement;
  /** Stable id of what the pencil edits (`group:home.hero`, `info:kontakti`), to find it again after a re-render. */
  key: string;
  label: string;
  kind: 'group' | 'inline' | 'card';
  click: () => void;
  /** Where to insert an `inline` pencil. */
  after?: HTMLElement;
  /** For pencils placed beside a host that sits in a link. */
  parentPlaced?: boolean;
}

interface Entry {
  spec: Spec;
  button: HTMLButtonElement;
  place?: () => void;
}

const DEBOUNCE_MS = 60;
const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Puts a pencil button on every editable block of the storefront (segment 15.4):
 *   - group pencils on `[data-cms-group]` hosts whose registry group belongs to this page (or is shared),
 *   - an inline pencil after the `h1` of an info page (dialog) and of a category (Filament screen),
 *   - a pencil bottom-left on the image of every product card (Filament screen).
 * Decoration is idempotent and follows re-renders: one debounced MutationObserver on `<body>` plus a pass after
 * every navigation. Pencils whose host is gone are removed.
 */
@Injectable({ providedIn: 'root' })
export class PencilDecoratorService {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly pageKey = inject(PageKeyService);
  private readonly renderer: Renderer2 = inject(RendererFactory2).createRenderer(null, null);
  private readonly destroyRef = inject(DestroyRef);

  private groups: RegistryGroup[] = [];
  private session: EditorSession | null = null;
  private actions: PencilActions | null = null;
  private readonly entries = new Map<HTMLElement, Entry>();
  private observer: MutationObserver | null = null;
  private nav: Subscription | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private readonly onResize = () => this.entries.forEach((e) => e.place?.());

  constructor() {
    this.destroyRef.onDestroy(() => this.stop());
  }

  start(groups: RegistryGroup[], session: EditorSession, actions: PencilActions): void {
    this.stop();
    this.groups = groups;
    this.session = session;
    this.actions = actions;

    this.nav = this.router.events
      .pipe(filter((e) => e instanceof NavigationEnd))
      // The routed page renders right after NavigationEnd.
      .subscribe(() => this.schedule());
    this.observer = new MutationObserver((records) => {
      if (records.some((r) => !this.isOwnMutation(r))) {
        this.schedule();
      }
    });
    this.observer.observe(this.document.body, { childList: true, subtree: true });
    this.document.defaultView?.addEventListener('resize', this.onResize);
    this.decorate();
  }

  /** Disconnects and removes every pencil (the admin session ended or the editor unloaded). */
  stop(): void {
    this.observer?.disconnect();
    this.observer = null;
    this.nav?.unsubscribe();
    this.nav = null;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.document.defaultView?.removeEventListener('resize', this.onResize);
    for (const entry of this.entries.values()) {
      this.remove(entry);
    }
    this.entries.clear();
  }

  /** Adds the missing pencils and removes the orphaned or no longer wanted ones. */
  decorate(): void {
    if (!this.session || !this.actions) {
      return;
    }
    const wanted = new Map<HTMLElement, Spec>();
    for (const spec of this.collect()) {
      wanted.set(spec.host, spec);
    }

    for (const [host, entry] of [...this.entries]) {
      if (!wanted.has(host) || !host.isConnected || !entry.button.isConnected) {
        this.remove(entry);
        this.entries.delete(host);
      }
    }
    for (const [host, spec] of wanted) {
      if (!this.entries.has(host)) {
        this.entries.set(host, this.create(spec));
      }
    }
  }

  private schedule(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.decorate();
    }, DEBOUNCE_MS);
  }

  /** Mutations caused by the editor itself (pencils, dialogs, toolbar) must not trigger another pass. */
  private isOwnMutation(record: MutationRecord): boolean {
    const own = (node: Node) =>
      node instanceof Element &&
      (node.classList.contains('admin-overlay') || node.hasAttribute('data-editor-ui'));
    const target = record.target instanceof Element ? record.target : record.target.parentElement;
    if (target?.closest('[data-editor-ui]')) {
      return true;
    }
    const nodes = [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)];
    return nodes.length > 0 && nodes.every(own);
  }

  private collect(): Spec[] {
    const actions = this.actions!;
    const urls = this.session!.urls;
    const page = this.pageKey.current();
    const specs: Spec[] = [];

    for (const group of this.groups) {
      if (group.page !== null && group.page !== page) {
        continue;
      }
      const host = this.document.querySelector<HTMLElement>(`[data-cms-group="${group.id}"]`);
      if (host) {
        specs.push({
          host,
          key: `group:${group.id}`,
          kind: 'group',
          label: `Редактирай: ${group.title}`,
          click: () => actions.openGroup(group.id),
          parentPlaced: host.tagName === 'A' || host.closest('a') !== null,
        });
      }
    }

    const infoRoot = this.document.querySelector<HTMLElement>('[data-cms-info]');
    const infoH1 = infoRoot?.querySelector<HTMLElement>('h1');
    if (infoRoot && infoH1) {
      const slug = infoRoot.getAttribute('data-cms-info')!;
      specs.push({
        host: infoH1,
        key: `info:${slug}`,
        after: infoH1,
        kind: 'inline',
        label: `Редактирай: ${infoH1.textContent?.trim() ?? slug}`,
        click: () => actions.openInfo(slug),
      });
    }

    const categoryH1 = this.document.querySelector<HTMLElement>('h1[data-cms-category]');
    if (categoryH1) {
      const id = categoryH1.getAttribute('data-cms-category')!;
      const name =
        categoryH1.getAttribute('data-cms-category-name') ?? categoryH1.textContent?.trim();
      specs.push({
        host: categoryH1,
        key: `category:${id}`,
        after: categoryH1,
        kind: 'inline',
        label: `Редактирай: категория „${name}“`,
        click: () => actions.navigate(urls.category_edit.replace('{id}', id)),
      });
    }

    for (const card of Array.from(
      this.document.querySelectorAll<HTMLElement>('main [data-product][data-product-id]'),
    )) {
      const visual = card.querySelector<HTMLElement>('.product-visual');
      if (visual) {
        const id = card.getAttribute('data-product-id')!;
        specs.push({
          host: visual,
          key: `product:${id}`,
          kind: 'card',
          label: `Редактирай: продукт ${card.getAttribute('data-product')}`,
          click: () => actions.navigate(urls.product_edit.replace('{id}', id)),
        });
      }
    }
    return specs;
  }

  private create(spec: Spec): Entry {
    const button = this.renderer.createElement('button') as HTMLButtonElement;
    button.type = 'button';
    button.className = 'admin-overlay' + (spec.kind === 'group' ? '' : ` ${spec.kind}`);
    button.setAttribute('aria-label', spec.label);
    button.setAttribute('data-pencil', spec.key);
    button.title = spec.label;
    button.appendChild(this.icon());
    button.addEventListener('click', (event) => {
      // The host may be a link or clickable (card image): the pencil must not follow it.
      event.preventDefault();
      event.stopPropagation();
      spec.click();
    });

    const entry: Entry = { spec, button };
    const host = spec.host;

    if (spec.kind === 'inline') {
      this.renderer.insertBefore(host.parentNode, button, host.nextSibling);
    } else if (spec.kind === 'card') {
      this.ensurePositioned(host);
      this.renderer.appendChild(host, button);
    } else if (spec.parentPlaced) {
      const parent = host.parentElement!;
      this.ensurePositioned(parent);
      entry.place = () => {
        button.style.left = `${host.offsetLeft + host.offsetWidth - 40}px`;
        button.style.top = `${host.offsetTop + 4}px`;
        button.style.right = 'auto';
      };
      this.renderer.appendChild(parent, button);
      entry.place();
    } else {
      this.ensurePositioned(host);
      this.renderer.addClass(host, 'admin-edit-host');
      this.renderer.appendChild(host, button);
    }
    return entry;
  }

  private remove(entry: Entry): void {
    entry.button.remove();
    if (entry.spec.kind === 'group' && !entry.spec.parentPlaced) {
      entry.spec.host.classList.remove('admin-edit-host');
    }
  }

  private ensurePositioned(el: HTMLElement): void {
    if (this.document.defaultView?.getComputedStyle(el).position === 'static') {
      el.style.position = 'relative';
    }
  }

  private icon(): SVGElement {
    const svg = this.document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    for (const d of ICONS['pencil'].paths) {
      const path = this.document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', d);
      svg.appendChild(path);
    }
    return svg;
  }
}
