import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ApiError } from '../../../core/api/api.service';
import { EditorApi } from '../editor-api.service';
import { ImagePickerComponent, checkImageFile } from './image-picker.component';

describe('checkImageFile', () => {
  it('accepts JPG, PNG, WebP and AVIF up to 15 MB', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp', 'image/avif']) {
      expect(checkImageFile({ type, size: 15 * 1024 * 1024 })).toBeNull();
    }
  });

  it('refuses other types and big files with the demo messages', () => {
    expect(checkImageFile({ type: 'image/gif', size: 10 })).toBe(
      'Позволени са JPG, PNG, WebP и AVIF.',
    );
    expect(checkImageFile({ type: 'image/png', size: 15 * 1024 * 1024 + 1 })).toBe(
      'Файлът е по-голям от 15 MB.',
    );
  });
});

describe('ImagePickerComponent', () => {
  const start = { path: 'content/a.jpg', url: '/storage/content/a.jpg', alt: 'Алт' };
  let upload: ReturnType<typeof vi.fn>;

  function setup() {
    upload = vi.fn();
    TestBed.configureTestingModule({
      providers: [{ provide: EditorApi, useValue: { uploadImage: upload } }],
    });
    const fixture = TestBed.createComponent(ImagePickerComponent);
    fixture.componentRef.setInput('label', 'Снимка');
    fixture.componentRef.setInput('value', start);
    const busy = vi.fn();
    fixture.componentInstance.busy.subscribe(busy);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const choose = async (file: File) => {
      const input = el.querySelector<HTMLInputElement>('input[type="file"]')!;
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change'));
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { fixture, el, busy, choose };
  }

  const file = (type: string, size = 100) => {
    const f = new File(['x'], 'a', { type });
    Object.defineProperty(f, 'size', { value: size });
    return f;
  };

  it('shows the preview, the labelled drop zone, the hint and the alt field', () => {
    const { el } = setup();
    expect(el.querySelector('img')!.getAttribute('src')).toBe(start.url);
    const zone = el.querySelector('.zone')!;
    expect(zone.getAttribute('role')).toBe('button');
    expect(zone.getAttribute('aria-label')).toBe('Изберете или плъзнете изображение');
    expect(zone.textContent).toContain('Избери файл');
    expect(zone.textContent).toContain('JPG, PNG, WebP, AVIF · до 15 MB');
    expect(el.textContent).toContain('Кратко описание за потребители на екранен четец.');
    expect(el.querySelector<HTMLInputElement>('input[type="text"]')!.maxLength).toBe(250);
  });

  it('shows «Няма изображение» without a url', () => {
    const { fixture, el } = setup();
    fixture.componentRef.setInput('value', { path: '', url: '', alt: '' });
    fixture.detectChanges();
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('.preview')!.textContent!.trim()).toBe('Няма изображение');
  });

  it('opens the file dialog from the keyboard', () => {
    const { el } = setup();
    const input = el.querySelector<HTMLInputElement>('input[type="file"]')!;
    const click = vi.spyOn(input, 'click');
    el.querySelector('.zone')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: ' ', bubbles: true }),
    );
    el.querySelector('.zone')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );
    expect(click).toHaveBeenCalledTimes(2);
  });

  it('uploads a chosen file at once, reports busy, and keeps the alt text', async () => {
    const { fixture, el, busy, choose } = setup();
    upload.mockReturnValue(
      of({ path: 'content/b.png', url: '/storage/content/b.png', width: 1, height: 1 }),
    );
    await choose(file('image/png'));

    expect(upload).toHaveBeenCalled();
    expect(fixture.componentInstance.value()).toEqual({
      path: 'content/b.png',
      url: '/storage/content/b.png',
      alt: 'Алт',
    });
    expect(el.querySelector('img')!.getAttribute('src')).toBe('/storage/content/b.png');
    expect(busy.mock.calls).toEqual([[true], [false]]);
  });

  it('rejects a wrong type or size before any request', async () => {
    const { el, choose } = setup();
    await choose(file('application/pdf'));
    expect(el.querySelector('.msg')!.textContent).toBe('Позволени са JPG, PNG, WebP и AVIF.');
    await choose(file('image/png', 16 * 1024 * 1024));
    expect(el.querySelector('.msg')!.textContent).toBe('Файлът е по-голям от 15 MB.');
    expect(upload).not.toHaveBeenCalled();
  });

  it('shows the server message when the upload fails and keeps the old image', async () => {
    const { fixture, el, busy, choose } = setup();
    upload.mockReturnValue(
      throwError(
        () => new ApiError(422, 'x', { image: ['Изображението не може да бъде прочетено.'] }),
      ),
    );
    await choose(file('image/png'));
    expect(el.querySelector('.msg')!.textContent).toBe('Изображението не може да бъде прочетено.');
    expect(fixture.componentInstance.value()).toEqual(start);
    expect(busy.mock.calls).toEqual([[true], [false]]);
  });

  it('updates the alt text as the admin types', () => {
    const { fixture, el } = setup();
    const alt = el.querySelector<HTMLInputElement>('input[type="text"]')!;
    alt.value = 'Нов';
    alt.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.value().alt).toBe('Нов');
  });
});
