import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { EditorBootstrapService } from '../../core/editor/editor-bootstrap.service';
import { ToastService } from '../../core/toast/toast.service';
import { EditorApi, SESSION_EXPIRED } from './editor-api.service';

describe('EditorApi session loss', () => {
  let unload: ReturnType<typeof vi.fn>;
  let api: EditorApi;
  let http: HttpTestingController;

  beforeEach(() => {
    unload = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: EditorBootstrapService, useValue: { unload } },
      ],
    });
    api = TestBed.inject(EditorApi);
    http = TestBed.inject(HttpTestingController);
  });

  it('shows the expired-session toast and unloads the editor on a 401', async () => {
    const result = firstValueFrom(api.registry());
    http
      .expectOne('/api/editor/registry')
      .flush(
        { message: 'Сесията изтече. Влезте отново.' },
        { status: 401, statusText: 'Unauthorized' },
      );

    await expect(result).rejects.toMatchObject({ status: 401 });
    expect(TestBed.inject(ToastService).message()).toBe(
      'Сесията ви е изтекла. Влезте отново в административния панел.',
    );
    expect(SESSION_EXPIRED).toBe(TestBed.inject(ToastService).message());
    expect(unload).toHaveBeenCalledTimes(1);
  });

  it('covers writes too (a save after the session ended)', async () => {
    const result = firstValueFrom(api.resetGroup('home.hero'));
    http.expectOne('/sanctum/csrf-cookie').flush('');
    await Promise.resolve();
    http
      .expectOne('/api/editor/content/home.hero')
      .flush({ message: 'x' }, { status: 401, statusText: 'Unauthorized' });
    await expect(result).rejects.toMatchObject({ status: 401 });
    expect(unload).toHaveBeenCalled();
  });

  it('leaves other errors alone', async () => {
    const result = firstValueFrom(api.registry());
    http
      .expectOne('/api/editor/registry')
      .flush({ message: 'x' }, { status: 500, statusText: 'err' });
    await expect(result).rejects.toMatchObject({ status: 500 });
    expect(unload).not.toHaveBeenCalled();
    expect(TestBed.inject(ToastService).message()).toBeNull();
  });
});
