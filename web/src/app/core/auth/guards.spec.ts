import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';
import { SessionStore } from '../../data/session.store';
import { authGuard, guestOnlyGuard } from './guards';

@Component({ template: '' })
class Blank {}

class FakeSession {
  readonly ready = signal(false);
  private readonly in = signal(false);
  readonly signedIn = this.in.asReadonly();
  signIn(value: boolean): void {
    this.in.set(value);
    this.ready.set(true);
  }
}

describe('route guards', () => {
  let session: FakeSession;
  let router: Router;

  beforeEach(() => {
    session = new FakeSession();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: Blank }]),
        { provide: SessionStore, useValue: session },
      ],
    });
    router = TestBed.inject(Router);
  });

  const run = (guard: typeof authGuard, url: string) =>
    TestBed.runInInjectionContext(() =>
      guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot),
    ) as Observable<boolean | UrlTree>;

  it('authGuard waits for ready, then sends a guest to /vhod with next', async () => {
    const result = firstValueFrom(run(authGuard, '/profil/danni?x=1'));
    let settled = false;
    void result.then(() => (settled = true));
    await Promise.resolve();
    TestBed.tick();
    expect(settled).toBe(false);

    session.signIn(false);
    TestBed.tick();
    const tree = (await result) as UrlTree;

    expect(router.serializeUrl(tree)).toBe('/vhod?next=%2Fprofil%2Fdanni%3Fx%3D1');
  });

  it('authGuard lets a signed-in customer through', async () => {
    session.signIn(true);
    const result = firstValueFrom(run(authGuard, '/profil'));
    TestBed.tick();

    expect(await result).toBe(true);
  });

  it('guestOnlyGuard sends a signed-in customer to /profil and lets a guest through', async () => {
    session.signIn(true);
    let result = firstValueFrom(run(guestOnlyGuard, '/vhod'));
    TestBed.tick();
    expect(router.serializeUrl((await result) as UrlTree)).toBe('/profil');

    const guest = new FakeSession();
    guest.signIn(false);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: Blank }]),
        { provide: SessionStore, useValue: guest },
      ],
    });
    result = firstValueFrom(run(guestOnlyGuard, '/vhod'));
    TestBed.tick();
    expect(await result).toBe(true);
  });
});
