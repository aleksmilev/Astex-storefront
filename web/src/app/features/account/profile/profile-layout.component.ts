import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  ActivatedRoute,
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter, map, startWith } from 'rxjs';
import { Crumb } from '../../../shared/ui/breadcrumb/breadcrumb.component';
import { ToastService } from '../../../core/toast/toast.service';
import { SessionStore } from '../../../data/session.store';
import { CustomerShellComponent } from '../../customer/customer-shell.component';
import { ButtonComponent } from '../../../shared/ui/button/button.component';
import { IconComponent } from '../../../shared/ui/icon/icon.component';
import { PanelComponent } from '../../../shared/ui/panel/panel.component';

/**
 * `/profil`: breadcrumb and h1, the sidebar (identity, tabs, links, logout) and the tab outlet. Also owns the
 * unverified-email banner and the `?verified=1|0` toast from the email link.
 */
@Component({
  selector: 'astex-profile-layout',
  imports: [
    CustomerShellComponent,
    PanelComponent,
    IconComponent,
    ButtonComponent,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <astex-customer-shell title="Моят профил" [crumbs]="crumbs()">
      @if (me(); as customer) {
        <div class="profile-layout">
          <astex-panel class="sidebar">
            <div class="identity">
              <span class="avatar">{{ customer.initials }}</span>
              <strong>{{ customer.name }}</strong>
              <span class="muted">{{ customer.email }}</span>
            </div>
            <nav aria-label="Профил">
              <a
                routerLink="/profil"
                routerLinkActive
                ariaCurrentWhenActive="page"
                [routerLinkActiveOptions]="{ exact: true }"
              >
                <astex-icon name="user" [size]="20" />Преглед
              </a>
              <a routerLink="/profil/danni" routerLinkActive ariaCurrentWhenActive="page">
                <astex-icon name="details" [size]="20" />Лични данни
              </a>
              <a routerLink="/profil/porachki" routerLinkActive ariaCurrentWhenActive="page">
                <astex-icon name="cart" [size]="20" />Моите поръчки
              </a>
              <a routerLink="/lyubimi"><astex-icon name="heart" [size]="20" />Любими продукти</a>
              <a routerLink="/kolichka"><astex-icon name="cart" [size]="20" />Количка</a>
              <button type="button" class="profile-exit" (click)="logout()">
                <astex-icon name="logout" [size]="20" />Изход
              </button>
            </nav>
          </astex-panel>
          <div class="main">
            @if (!customer.email_verified) {
              <div class="notice" id="verify-banner">
                <p>
                  <strong>Потвърдете имейла си.</strong> Изпратихме връзка на {{ customer.email }}.
                </p>
                <button
                  astexBtn="secondary"
                  type="button"
                  [disabled]="resending()"
                  (click)="resend()"
                >
                  Изпрати отново
                </button>
              </div>
            }
            <router-outlet />
          </div>
        </div>
      }
    </astex-customer-shell>
  `,
  styles: `
    .profile-layout {
      display: grid;
      grid-template-columns: 278px minmax(0, 1fr);
      gap: 24px;
      align-items: start;
    }
    .sidebar {
      padding: 0;
      overflow: hidden;
    }
    .identity {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 5px;
      padding: 22px;
      text-align: center;
      overflow-wrap: anywhere;
      background: #f8f8fb;
      border-bottom: 1px solid var(--line);
    }
    .avatar {
      display: grid;
      place-items: center;
      width: 58px;
      height: 58px;
      margin-bottom: 5px;
      font-size: 24px;
      font-weight: 800;
      color: var(--accent);
      background: #e8e1ff;
      border-radius: 50%;
    }
    .identity > strong {
      font-size: 17px;
    }
    .muted {
      color: var(--muted);
    }
    nav {
      display: grid;
      gap: 4px;
      padding: 12px;
    }
    nav a,
    nav button {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px;
      font: inherit;
      font-size: 15px;
      font-weight: 600;
      color: var(--ink);
      text-align: left;
      text-decoration: none;
      cursor: pointer;
      background: none;
      border: 0;
      border-radius: 6px;
    }
    nav a:hover,
    nav a[aria-current='page'] {
      color: var(--accent);
      background: #f0edff;
    }
    nav button.profile-exit {
      margin-top: 7px;
      color: var(--muted);
      border-top: 1px solid var(--line);
      border-radius: 0;
    }
    nav button.profile-exit:hover {
      color: var(--accent);
    }
    .main {
      display: grid;
      gap: 20px;
      min-width: 0;
    }
    .notice {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 16px;
      background: #eef1f7;
      border-left: 3px solid var(--accent);
      border-radius: 4px;
    }
    .notice p {
      margin: 0;
    }
    @media (max-width: 850px) {
      .profile-layout {
        grid-template-columns: 1fr;
      }
      nav {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      nav a,
      nav button {
        padding: 9px;
        font-size: 14px;
      }
      nav button.profile-exit {
        margin: 0;
        border: 0;
      }
      .identity {
        flex-direction: row;
        flex-wrap: wrap;
        justify-content: flex-start;
        text-align: left;
      }
      .avatar {
        margin: 0 6px 0 0;
      }
    }
  `,
})
export class ProfileLayoutComponent {
  private readonly session = inject(SessionStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e) => e instanceof NavigationEnd),
      map(() => this.router.url),
      startWith(this.router.url),
    ),
    { initialValue: this.router.url },
  );

  /** An order's page adds a third level: «Начало › Моят профил › Поръчка #AX-…». */
  protected readonly crumbs = computed<Crumb[] | null>(() => {
    const match = /^\/profil\/porachki\/([^/?#]+)/.exec(this.url());
    return match
      ? [
          { label: 'Моят профил', link: '/profil' },
          { label: `Поръчка #${decodeURIComponent(match[1])}` },
        ]
      : null;
  });

  protected readonly me = this.session.customer;
  protected readonly resending = signal(false);

  constructor() {
    // `?verified=1|0` comes from the link in the email: toast, then drop the parameter.
    this.route.queryParamMap
      .pipe(takeUntilDestroyed())
      .subscribe((params) => this.handleVerified(params.get('verified')));
  }

  private handleVerified(flag: string | null): void {
    if (flag !== '1' && flag !== '0') {
      return;
    }
    this.toast.show(
      flag === '1' ? 'Имейлът е потвърден.' : 'Връзката за потвърждение е невалидна или е изтекла.',
    );
    if (flag === '1') {
      void this.session.refresh();
    }
    void this.router.navigate([], { queryParams: { verified: null }, replaceUrl: true });
  }

  protected async resend(): Promise<void> {
    if (this.resending()) return;
    this.resending.set(true);
    try {
      await this.session.resendVerification();
      this.toast.show('Изпратихме нова връзка за потвърждение.');
    } catch (e) {
      this.toast.show(e instanceof Error ? e.message : 'Възникна грешка. Опитайте отново.');
    } finally {
      this.resending.set(false);
    }
  }

  protected async logout(): Promise<void> {
    await this.session.logout();
    await this.router.navigateByUrl('/');
    this.toast.show('Излязохте от профила си.');
  }
}
