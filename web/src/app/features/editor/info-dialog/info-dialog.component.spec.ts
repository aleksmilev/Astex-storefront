import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiError } from '../../../core/api/api.service';
import { ToastService } from '../../../core/toast/toast.service';
import { InfoApi } from '../../info/info.api';
import { EditorApi, RawInfoPage } from '../editor-api.service';
import { EditorConfirmService } from '../ui/editor-confirm.service';
import { InfoDialogComponent } from './info-dialog.component';

beforeAll(() => {
  const proto = HTMLDialogElement.prototype as unknown as Record<string, unknown>;
  proto['showModal'] ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  proto['close'] ??= function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  };
});

const PAGE: RawInfoPage = {
  key: 'delivery',
  slug: 'dostavka-i-plashtane',
  title: 'Доставка и плащане',
  lead: 'Как доставяме',
  sections: [
    { heading: 'Първи', html: '<p>Тел. {{phone}}</p>' },
    { heading: 'Втори', html: '<p>Две</p>' },
  ],
};

describe('InfoDialogComponent', () => {
  let api: { saveInfoPage: ReturnType<typeof vi.fn> };
  let confirm: ReturnType<typeof vi.fn>;

  function setup(page: RawInfoPage = PAGE) {
    api = { saveInfoPage: vi.fn(() => of(page)) };
    confirm = vi.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: EditorApi, useValue: api },
        { provide: EditorConfirmService, useValue: { confirm } },
      ],
    });
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const bust = vi.spyOn(TestBed.inject(InfoApi), 'bustCache');
    const fixture = TestBed.createComponent(InfoDialogComponent);
    fixture.componentRef.setInput('page', page);
    fixture.componentInstance.init();
    const closed = vi.fn();
    fixture.componentInstance.closed.subscribe(closed);
    document.body.append(fixture.nativeElement);
    fixture.detectChanges();
    fixture.componentInstance.open();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const q = <T extends Element>(s: string) => el.querySelector<T>(s)!;
    return {
      fixture,
      el,
      closed,
      navigate,
      bust,
      q,
      cards: () => Array.from(el.querySelectorAll('section.card')),
      error: () => q('p[role="alert"].error').textContent!.trim(),
      headings: () =>
        Array.from(el.querySelectorAll<HTMLInputElement>('input[name$=".heading"]')).map(
          (i) => i.value,
        ),
      click: (label: string, index = 0) => {
        el.querySelectorAll<HTMLButtonElement>(`button[aria-label="${label}"]`)[index].click();
        fixture.detectChanges();
      },
      type: (input: HTMLInputElement | HTMLTextAreaElement, value: string) => {
        input.value = value;
        input.dispatchEvent(new Event('input'));
        fixture.detectChanges();
      },
      submit: async () => {
        el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
        await fixture.whenStable();
        fixture.detectChanges();
      },
    };
  }

  afterEach(() => document.querySelectorAll('astex-info-dialog').forEach((e) => e.remove()));

  it('shows the title, lead and a card per section with the demo labels and hint', () => {
    const t = setup();
    expect(t.q('h2').textContent).toBe('Страница: Доставка и плащане');
    expect(t.q<HTMLInputElement>('input[name="title"]').value).toBe('Доставка и плащане');
    expect(t.q<HTMLTextAreaElement>('textarea[name="lead"]').value).toBe('Как доставяме');
    expect(t.cards().length).toBe(2);
    expect(t.cards()[0].querySelector('h4')!.textContent).toBe('Раздел 1');
    const area = t.q<HTMLTextAreaElement>('textarea[aria-label="Съдържание на раздел 1"]');
    expect(area.value).toBe('<p>Тел. {{phone}}</p>');
    expect(area.rows).toBe(6);
    expect(t.el.textContent).toContain(
      'Позволени: p, a, ul, ol, li, strong, em, br, h3, table, details, summary. Останалото се премахва при запазване.',
    );
    expect(t.el.textContent).toContain('Преглед:');
    expect(t.q('dialog').classList).toContain('wide');
  });

  it('renders a live preview cleaned like the server', () => {
    const t = setup();
    const area = t.q<HTMLTextAreaElement>('textarea[aria-label="Съдържание на раздел 2"]');
    t.type(
      area,
      '<p onclick="x()">Здравей<script>alert(1)</script></p><details><summary>Q</summary>A</details><img src=x onerror=y>',
    );
    const preview = t.cards()[1].querySelector('.preview')!;
    expect(preview.innerHTML).toBe('<p>Здравей</p><details><summary>Q</summary>A</details>');
  });

  it('reorders sections', () => {
    const t = setup();
    t.click('Надолу', 0);
    expect(t.headings()).toEqual(['Втори', 'Първи']);
    t.click('Нагоре', 1);
    expect(t.headings()).toEqual(['Първи', 'Втори']);
    expect(
      t.el.querySelectorAll<HTMLButtonElement>('button[aria-label="Нагоре"]')[0].disabled,
    ).toBe(true);
    expect(
      t.el.querySelectorAll<HTMLButtonElement>('button[aria-label="Надолу"]')[1].disabled,
    ).toBe(true);
  });

  it('removes a section and adds an empty one', () => {
    const t = setup();
    t.click('Премахни раздела', 0);
    expect(t.headings()).toEqual(['Втори']);
    t.el.querySelector<HTMLButtonElement>('button.add')!.click();
    t.fixture.detectChanges();
    expect(t.headings()).toEqual(['Втори', '']);
    expect(t.q<HTMLTextAreaElement>('textarea[aria-label="Съдържание на раздел 2"]').value).toBe(
      '<p></p>',
    );
  });

  it('stops adding at 20 sections', () => {
    const t = setup();
    for (let i = 0; i < 25; i++) t.el.querySelector<HTMLButtonElement>('button.add')!.click();
    t.fixture.detectChanges();
    expect(t.cards().length).toBe(20);
    expect(t.error()).toBe('Най-много 20 раздела.');
  });

  it('validates in order with the demo messages and focuses the field', async () => {
    const t = setup();
    t.type(t.q('input[name="title"]'), ' ');
    await t.submit();
    expect(t.error()).toBe('Попълнете „Заглавие“.');

    t.type(t.q('input[name="title"]'), 'Ок');
    t.type(t.q('textarea[name="lead"]'), 'a'.repeat(601));
    await t.submit();
    expect(t.error()).toBe('„Въведение“ е твърде дълго.');

    t.type(t.q('textarea[name="lead"]'), 'Ок');
    t.type(t.q('input[name="sections.1.heading"]'), '');
    await t.submit();
    expect(t.error()).toBe('Попълнете „Заглавие на раздела“.');
    expect(document.activeElement).toBe(t.q('input[name="sections.1.heading"]'));

    t.type(t.q('input[name="sections.1.heading"]'), 'Х');
    t.type(t.q('textarea[name="sections.0.html"]'), '');
    await t.submit();
    expect(t.error()).toBe('Попълнете „Съдържание“.');
    expect(api.saveInfoPage).not.toHaveBeenCalled();
  });

  it('requires at least one section', async () => {
    const t = setup();
    t.click('Премахни раздела', 1);
    t.click('Премахни раздела', 0);
    await t.submit();
    expect(t.error()).toBe('Добавете поне един раздел.');
  });

  it('saves, reloads the page data in place, toasts and closes', async () => {
    const t = setup();
    t.type(t.q('textarea[name="lead"]'), ' Ново въведение ');
    t.click('Надолу', 0);
    await t.submit();

    expect(api.saveInfoPage).toHaveBeenCalledWith('dostavka-i-plashtane', {
      title: 'Доставка и плащане',
      lead: 'Ново въведение',
      sections: [
        { heading: 'Втори', html: '<p>Две</p>' },
        { heading: 'Първи', html: '<p>Тел. {{phone}}</p>' },
      ],
    });
    expect(t.bust).toHaveBeenCalled();
    expect(t.navigate).toHaveBeenCalledWith(expect.any(String), { onSameUrlNavigation: 'reload' });
    expect(TestBed.inject(ToastService).message()).toBe('Промените са запазени.');
    expect(t.closed).toHaveBeenCalled();
  });

  it('shows a server error and stays open', async () => {
    const t = setup();
    api.saveInfoPage.mockReturnValue(
      throwError(
        () => new ApiError(422, 'x', { 'sections.0.html': ['„Съдържание“ е твърде дълго.'] }),
      ),
    );
    t.type(t.q('textarea[name="lead"]'), 'Друго');
    await t.submit();
    expect(t.error()).toBe('„Съдържание“ е твърде дълго.');
    expect(document.activeElement).toBe(t.q('textarea[name="sections.0.html"]'));
    expect(t.closed).not.toHaveBeenCalled();
  });

  it('asks before discarding changes, including a reorder', async () => {
    const t = setup();
    t.click('Надолу', 0);
    confirm.mockResolvedValue(false);
    t.el.querySelector<HTMLButtonElement>('button.secondary')!.click();
    await t.fixture.whenStable();
    expect(confirm).toHaveBeenCalledWith({
      title: 'Отхвърляне на промените',
      message: 'Имате незапазени промени. Искате ли да ги отхвърлите?',
      confirm: 'Отхвърли',
    });
    expect(t.closed).not.toHaveBeenCalled();
  });

  it('closes without asking when nothing changed', async () => {
    const t = setup();
    t.el.querySelector<HTMLButtonElement>('button.secondary')!.click();
    await t.fixture.whenStable();
    expect(confirm).not.toHaveBeenCalled();
    expect(t.closed).toHaveBeenCalled();
  });
});
