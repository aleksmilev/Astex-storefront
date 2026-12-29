import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  effect,
  inject,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { IconComponent } from '../../shared/ui/icon/icon.component';

/** The `q` of the current URL when it is `/tarsene`, else ''. */
export function searchQueryOf(router: Router, url: string): string {
  const tree = router.parseUrl(url);
  const path = tree.root.children['primary']?.segments.map((s) => s.path).join('/');
  return path === 'tarsene' ? (tree.queryParams['q'] ?? '') : '';
}

/**
 * Header search. A native GET form to `/tarsene` (works before hydration); after hydration the submit is
 * handled here: empty → `/katalog`, otherwise `/tarsene?q=<trimmed>`. The input mirrors `q` on `/tarsene`.
 */
@Component({
  selector: 'astex-search-form',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form action="/tarsene" method="get" role="search" (submit)="submit($event)">
      <label class="sr-only" for="q">Търсене в магазина</label>
      <input
        #input
        id="q"
        name="q"
        type="search"
        placeholder="Търсете продукт, марка или код"
        [value]="query()"
      />
      <button type="submit"><astex-icon name="search" /><span>Търси</span></button>
    </form>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
    }
    form {
      display: flex;
      align-items: stretch;
      min-width: 0;
      height: 50px;
      overflow: hidden;
      background: #fff;
      border: 1px solid #cbd2df;
      border-radius: 6px;
    }
    form:focus-within {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px #5b3fd61a;
    }
    input {
      flex: 1;
      min-width: 0;
      padding: 0 16px;
      font-size: 16px;
      background: transparent;
      border: 0;
      outline: none;
    }
    button {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 0 20px;
      font-weight: 700;
      color: #fff;
      background: var(--accent);
      border: 0;
      cursor: pointer;
    }
    button:hover {
      filter: brightness(0.94);
    }
    @media (max-width: 760px) {
      form {
        height: 46px;
      }
      button {
        padding: 0 14px;
      }
    }
  `,
})
export class SearchFormComponent {
  private readonly router = inject(Router);
  private readonly input = viewChild.required<ElementRef<HTMLInputElement>>('input');

  protected readonly query = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => searchQueryOf(this.router, e.urlAfterRedirects)),
    ),
    { initialValue: searchQueryOf(this.router, this.router.url) },
  );

  constructor() {
    // `[value]` only writes when the signal changes, so keep the box in step with the URL explicitly.
    effect(() => {
      const q = this.query();
      this.input().nativeElement.value = q;
    });
  }

  protected submit(event: Event): void {
    event.preventDefault();
    const q = this.input().nativeElement.value.trim();
    void (q
      ? this.router.navigate(['/tarsene'], { queryParams: { q } })
      : this.router.navigateByUrl('/katalog'));
  }
}
