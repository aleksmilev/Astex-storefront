import { TestBed } from '@angular/core/testing';
import { ApiError } from '../../core/api/api.service';
import { InquiryApi } from '../../core/api/inquiry-api.service';
import { ToastService } from '../../core/toast/toast.service';
import { ContactFormComponent } from './contact-form.component';

function setup() {
  const submitContact = vi.fn();
  const show = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      { provide: InquiryApi, useValue: { submitContact } },
      { provide: ToastService, useValue: { show } },
    ],
  });
  const f = TestBed.createComponent(ContactFormComponent);
  f.detectChanges();
  return { f, el: f.nativeElement as HTMLElement, submitContact, show };
}

function type(el: HTMLElement, selector: string, value: string): void {
  const input = el.querySelector<HTMLInputElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input'));
}

const fill = (el: HTMLElement) => {
  type(el, '[formcontrolname=name]', 'Иван Петров');
  type(el, '[formcontrolname=email]', 'ivan@example.com');
  type(el, '[formcontrolname=message]', 'Здравейте');
};

const send = async (
  f: { detectChanges(): void; whenStable(): Promise<unknown> },
  el: HTMLElement,
) => {
  el.querySelector('form')!.dispatchEvent(new Event('submit'));
  await f.whenStable();
  f.detectChanges();
};

describe('ContactFormComponent', () => {
  it('offers the four subjects with «Продукти и оферти» first', () => {
    const { el } = setup();
    const options = [...el.querySelectorAll('option')].map((o) => o.textContent);
    expect(options).toEqual(['Продукти и оферти', 'Доставка', 'Сервиз', 'Друг въпрос']);
  });

  it('does not send an invalid form', async () => {
    const { f, el, submitContact } = setup();
    await send(f, el);
    expect(submitContact).not.toHaveBeenCalled();
  });

  it('posts the chosen subject, then resets, toasts and shows the status', async () => {
    const { f, el, submitContact, show } = setup();
    submitContact.mockResolvedValue({ number: 'RQ-1', kind: 'contact' });
    fill(el);
    type(el, 'select', 'service');
    await send(f, el);
    expect(submitContact.mock.calls[0][0]).toMatchObject({ subject: 'service', website: '' });
    expect(el.querySelector<HTMLSelectElement>('select')!.value).toBe('products');
    expect(el.querySelector('[role=status]')!.textContent).toBe(
      'Благодарим! Съобщението е прието.',
    );
    expect(show).toHaveBeenCalledWith('Благодарим! Съобщението е прието.');
  });

  it('shows the throttle message in the status line', async () => {
    const { f, el, submitContact } = setup();
    submitContact.mockRejectedValue(
      new ApiError(429, 'Твърде много опити. Опитайте отново по-късно.'),
    );
    fill(el);
    await send(f, el);
    expect(el.querySelector('[role=status]')!.textContent).toContain('Твърде много опити');
  });
});
