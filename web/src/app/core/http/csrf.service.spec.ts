import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CsrfService } from './csrf.service';

describe('CsrfService', () => {
  it('requests the Sanctum cookie once and reuses it', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const ctrl = TestBed.inject(HttpTestingController);
    const csrf = TestBed.inject(CsrfService);

    const first = csrf.ensure();
    ctrl.expectOne('/sanctum/csrf-cookie').flush('');
    await first;
    await csrf.ensure();

    ctrl.expectNone('/sanctum/csrf-cookie');
  });
});
