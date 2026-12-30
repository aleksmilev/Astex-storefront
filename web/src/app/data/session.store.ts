import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { ApiError, ApiService } from '../core/api/api.service';
import { isBrowser } from '../core/platform';
import { BasketStore } from './basket.store';
import { Me, PasswordChangeDto, ProfileDto, RegisterDto, ResetPasswordDto } from './session.model';

/**
 * Who is signed in. Browser only: SSR renders the guest state and never calls `/api/me`.
 *
 * - `init()` asks `/api/me` once after hydration and sets `ready`.
 * - Login, register, reset and logout change the baskets' owner on the server, so each reloads the baskets.
 * - A 401 on a write means another device changed the password: the store then behaves as signed out.
 * - Errors are thrown as `ApiError` for the forms to map (422 field errors, 429 throttle message).
 */
@Injectable({ providedIn: 'root' })
export class SessionStore {
  private readonly api = inject(ApiService);
  private readonly baskets = inject(BasketStore);
  private readonly browser = isBrowser();

  private readonly me = signal<Me | null>(null);
  private readonly isReady = signal(false);
  private readonly changes = signal(0);

  readonly customer = this.me.asReadonly();
  readonly signedIn = computed(() => this.me() !== null);
  /** True once `/api/me` has answered in the browser (or failed: then the visitor counts as a guest). */
  readonly ready = this.isReady.asReadonly();
  /** Increments whenever the signed-in state changes (login, register, reset, logout, session lost). */
  readonly authChanged = this.changes.asReadonly();

  async init(): Promise<void> {
    if (!this.browser || this.isReady()) {
      return;
    }
    await this.refresh();
    this.isReady.set(true);
  }

  /** Reads `/api/me` again. A failure leaves the current state. */
  async refresh(): Promise<void> {
    if (!this.browser) {
      return;
    }
    try {
      const res = await firstValueFrom(this.api.get<{ data: Me | null }>('/api/me'));
      this.setCustomer(res.data);
    } catch {
      /* keep what we have */
    }
  }

  async login(email: string, password: string): Promise<Me> {
    const res = await firstValueFrom(
      this.api.post<{ data: Me }>('/api/auth/login', { email, password }),
    );
    return this.signedInAs(res.data);
  }

  async register(dto: RegisterDto): Promise<Me> {
    const res = await firstValueFrom(this.api.post<{ data: Me }>('/api/auth/register', dto));
    return this.signedInAs(res.data);
  }

  async resetPassword(dto: ResetPasswordDto): Promise<Me> {
    const res = await firstValueFrom(this.api.post<{ data: Me }>('/api/auth/reset-password', dto));
    return this.signedInAs(res.data);
  }

  /** Always ends signed out locally, even if the request fails (the session may already be gone). */
  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.api.post<void>('/api/auth/logout'));
    } catch {
      /* already signed out, or offline: the next /api/me tells the truth */
    } finally {
      this.setCustomer(null);
      await this.baskets.reload();
    }
  }

  /** Returns whether the email changed (the page then asks the customer to confirm the new one). */
  async updateProfile(dto: ProfileDto): Promise<{ me: Me; emailChanged: boolean }> {
    const res = await this.guarded(
      this.api.put<{ data: Me; meta: { email_changed: boolean } }>('/api/me', dto),
    );
    this.me.set(res.data);
    return { me: res.data, emailChanged: res.meta.email_changed };
  }

  async changePassword(dto: PasswordChangeDto): Promise<void> {
    await this.guarded(this.api.put<void>('/api/me/password', dto));
  }

  async forgotPassword(email: string): Promise<string> {
    const res = await firstValueFrom(
      this.api.post<{ message: string }>('/api/auth/forgot-password', { email }),
    );
    return res.message;
  }

  async resendVerification(): Promise<void> {
    await this.guarded(this.api.post<void>('/api/auth/email/verification-notification'));
  }

  private async signedInAs(me: Me): Promise<Me> {
    this.setCustomer(me);
    await this.baskets.reload();
    return me;
  }

  private setCustomer(me: Me | null): void {
    const before = this.me()?.id ?? null;
    this.me.set(me);
    if (before !== (me?.id ?? null)) {
      this.changes.update((n) => n + 1);
    }
  }

  /** Runs a personal write; a 401 ends the local session. */
  private async guarded<T>(request: Observable<T>): Promise<T> {
    try {
      return await firstValueFrom(request);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        this.setCustomer(null);
        await this.baskets.reload();
      }
      throw err;
    }
  }
}
