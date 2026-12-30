import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of, throwError } from 'rxjs';
import { ApiError } from '../../../core/api/api.service';
import { ToastService } from '../../../core/toast/toast.service';
import { ContentStore } from '../../../data/content.store';
import { EditorApi } from '../editor-api.service';
import { RegistryGroup } from '../editor-registry.model';
import { ImagePickerComponent } from '../image-picker/image-picker.component';
import { EditorConfirmService } from '../ui/editor-confirm.service';
import { GroupDialogComponent } from './group-dialog.component';

beforeAll(() => {
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  proto['showModal'] ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  proto['close'] ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});

const IMG = {
  url: '/storage/content/defaults/hero.webp',
  path: 'content/defaults/hero.webp',
  alt: 'Стар',
};

function group(over: Partial<RegistryGroup> = {}): RegistryGroup {
  return {
    id: 'home.hero',
    title: 'Основен банер',
    page: 'home',
    overridden: false,
    fields: [
      { heading: 'Текстове' },
      {
        key: 'home.hero.title',
        label: 'Заглавие',
        type: 'long',
        max: 120,
        value: 'Първо\nВторо',
        default: 'Първо\nВторо',
      },
      {
        key: 'home.hero.email',
        label: 'Имейл',
        type: 'email',
        max: 80,
        value: 'a@b.bg',
        default: 'a@b.bg',
      },
    ],
    images: [{ key: 'home.hero', label: 'Снимка на банера', value: IMG, default: IMG }],
    ...over,
  };
}

describe('GroupDialogComponent', () => {
  let api: { saveGroup: ReturnType<typeof vi.fn>; resetGroup: ReturnType<typeof vi.fn> };
  let confirm: ReturnType<typeof vi.fn>;
  let refresh: ReturnType<typeof vi.spyOn>;

  function setup(g: RegistryGroup = group()) {
    api = { saveGroup: vi.fn(() => of(g)), resetGroup: vi.fn(() => of(g)) };
    confirm = vi.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        { provide: EditorApi, useValue: api },
        { provide: EditorConfirmService, useValue: { confirm } },
      ],
    });
    refresh = vi.spyOn(TestBed.inject(ContentStore), 'refresh').mockResolvedValue();
    const fixture = TestBed.createComponent(GroupDialogComponent);
    fixture.componentRef.setInput('group', g);
    fixture.componentInstance.init();
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);
    document.body.append(fixture.nativeElement);
    fixture.detectChanges();
    fixture.componentInstance.open();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      el,
      closed,
      title: () => el.querySelector<HTMLTextAreaElement>('textarea[name="home.hero.title"]')!,
      email: () => el.querySelector<HTMLInputElement>('input[name="home.hero.email"]')!,
      error: () => el.querySelector('p[role="alert"].error')!.textContent!.trim(),
      submit: async () => {
        el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
        await fixture.whenStable();
        fixture.detectChanges();
      },
      type: (input: HTMLInputElement | HTMLTextAreaElement, value: string) => {
        input.value = value;
        input.dispatchEvent(new Event('input'));
        fixture.detectChanges();
      },
    };
  }

  afterEach(() => document.querySelectorAll('astex-group-dialog').forEach((e) => e.remove()));

  it('shows the group title, headings, current values and the image picker', () => {
    const t = setup();
    expect(t.el.querySelector('h2')!.textContent).toBe('Основен банер');
    expect(t.el.querySelector('h3')!.textContent).toBe('Текстове');
    expect(t.title().value).toBe('Първо\nВторо');
    expect(t.title().rows).toBe(2);
    expect(t.title().maxLength).toBe(120);
    expect(t.email().type).toBe('email');
    expect(t.el.querySelector('dialog')!.classList).toContain('wide');
    expect(t.el.querySelector('astex-image-picker h4')!.textContent).toBe('Снимка на банера');
  });

  it('shows the reset button only when the group has overrides', () => {
    expect(setup().el.querySelector('.reset')).toBeNull();
    TestBed.resetTestingModule();
    expect(
      setup(group({ overridden: true }))
        .el.querySelector('.reset')!
        .textContent!.trim(),
    ).toBe('Върни по подразбиране');
  });

  it('shows the first validation error in order, focuses the field and sends nothing', async () => {
    const t = setup();
    t.type(t.title(), '   ');
    t.type(t.email(), 'bad');
    await t.submit();
    expect(t.error()).toBe('Попълнете „Заглавие“.');
    expect(document.activeElement).toBe(t.title());

    t.type(t.title(), 'Ок');
    await t.submit();
    expect(t.error()).toBe('Въведете валиден имейл за „Имейл“.');
    expect(document.activeElement).toBe(t.email());
    expect(api.saveGroup).not.toHaveBeenCalled();
  });

  it('closes without a request when nothing changed', async () => {
    const t = setup();
    await t.submit();
    expect(api.saveGroup).not.toHaveBeenCalled();
    expect(t.closed).toHaveBeenCalled();
  });

  it('sends only the changed values, refreshes the content, toasts and closes', async () => {
    const t = setup();
    t.type(t.title(), '  Ново\nзаглавие ');
    await t.submit();

    expect(api.saveGroup).toHaveBeenCalledWith('home.hero', {
      values: { 'home.hero.title': 'Ново\nзаглавие' },
      images: {},
    });
    expect(refresh).toHaveBeenCalled();
    expect(TestBed.inject(ToastService).message()).toBe('Промените са запазени.');
    expect(t.closed).toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
  });

  it('asks before replacing an image and aborts with the demo message when declined', async () => {
    const t = setup();
    const picker = t.fixture.debugElement.query(By.directive(ImagePickerComponent));
    picker.componentInstance.value.set({
      ...IMG,
      path: 'content/new.jpg',
      url: '/storage/content/new.jpg',
    });
    t.fixture.detectChanges();
    confirm.mockResolvedValue(false);
    await t.submit();

    expect(confirm).toHaveBeenCalledWith({
      title: 'Замяна на изображение',
      message: 'Новото изображение ще замени текущото при запазване на промените.',
      confirm: 'Замени изображението',
    });
    expect(t.error()).toBe('Промените не са запазени.');
    expect(api.saveGroup).not.toHaveBeenCalled();

    confirm.mockResolvedValue(true);
    await t.submit();
    expect(api.saveGroup).toHaveBeenCalledWith('home.hero', {
      values: {},
      images: { 'home.hero': { path: 'content/new.jpg', alt: 'Стар' } },
    });
  });

  it('sends an alt text change on its own without the replace confirmation', async () => {
    const t = setup();
    const picker = t.fixture.debugElement.query(By.directive(ImagePickerComponent));
    picker.componentInstance.value.set({ ...IMG, alt: ' Нов текст ' });
    t.fixture.detectChanges();
    await t.submit();
    expect(confirm).not.toHaveBeenCalled();
    expect(api.saveGroup).toHaveBeenCalledWith('home.hero', {
      values: {},
      images: { 'home.hero': { path: IMG.path, alt: 'Нов текст' } },
    });
  });

  it('holds the save while an image uploads', async () => {
    const t = setup();
    t.type(t.title(), 'Друго');
    const picker = t.fixture.debugElement.query(By.directive(ImagePickerComponent));
    picker.componentInstance.busy.emit(true);
    t.fixture.detectChanges();
    expect(t.el.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(true);
    await t.submit();
    expect(t.error()).toBe('Изчакайте обработката на изображението.');
    expect(api.saveGroup).not.toHaveBeenCalled();

    picker.componentInstance.busy.emit(false);
    t.fixture.detectChanges();
    expect(t.el.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled).toBe(false);
  });

  it('asks before discarding unsaved changes, and stays open when declined', async () => {
    const t = setup();
    await t.el.querySelector<HTMLButtonElement>('button.secondary')!.click();
    await t.fixture.whenStable();
    expect(confirm).not.toHaveBeenCalled();
    expect(t.closed).toHaveBeenCalledTimes(1);

    TestBed.resetTestingModule();
    const d = setup();
    d.type(d.title(), 'Промяна');
    confirm.mockResolvedValue(false);
    d.el.querySelector<HTMLButtonElement>('button.secondary')!.click();
    await d.fixture.whenStable();
    expect(confirm).toHaveBeenCalledWith({
      title: 'Отхвърляне на промените',
      message: 'Имате незапазени промени. Искате ли да ги отхвърлите?',
      confirm: 'Отхвърли',
    });
    expect(d.closed).not.toHaveBeenCalled();

    confirm.mockResolvedValue(true);
    d.el.querySelector<HTMLButtonElement>('button.secondary')!.click();
    await d.fixture.whenStable();
    expect(d.closed).toHaveBeenCalled();
  });

  it('resets after confirmation, refreshes, toasts and closes', async () => {
    const t = setup(group({ overridden: true }));
    t.el.querySelector<HTMLButtonElement>('.reset')!.click();
    await t.fixture.whenStable();

    expect(confirm).toHaveBeenCalledWith({
      title: 'Връщане по подразбиране',
      message:
        'Всички промени в „Основен банер“ ще бъдат премахнати и ще се покажат първоначалните текстове и снимки.',
      confirm: 'Върни',
    });
    expect(api.resetGroup).toHaveBeenCalledWith('home.hero');
    expect(refresh).toHaveBeenCalled();
    expect(TestBed.inject(ToastService).message()).toBe('Върнато по подразбиране.');
    expect(t.closed).toHaveBeenCalled();
  });

  it('does not reset when the confirmation is declined', async () => {
    const t = setup(group({ overridden: true }));
    confirm.mockResolvedValue(false);
    t.el.querySelector<HTMLButtonElement>('.reset')!.click();
    await t.fixture.whenStable();
    expect(api.resetGroup).not.toHaveBeenCalled();
  });

  it('shows a server validation error and focuses its field', async () => {
    const t = setup();
    api.saveGroup.mockReturnValue(
      throwError(
        () => new ApiError(422, 'x', { 'home.hero.email': ['Въведете валиден имейл за „Имейл“.'] }),
      ),
    );
    t.type(t.title(), 'Друго');
    await t.submit();
    expect(t.error()).toBe('Въведете валиден имейл за „Имейл“.');
    expect(document.activeElement).toBe(t.email());
    expect(t.closed).not.toHaveBeenCalled();
  });
});
