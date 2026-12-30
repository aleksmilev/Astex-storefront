import { TestBed } from '@angular/core/testing';
import { ApiError } from '../../core/api/api.service';
import { InquiryApi } from '../../core/api/inquiry-api.service';
import { ToastService } from '../../core/toast/toast.service';
import { ProductQuestionFormComponent } from './product-question-form.component';

function setup() {
  const submitQuestion = vi.fn();
  const show = vi.fn();
  TestBed.configureTestingModule({
    providers: [
      { provide: InquiryApi, useValue: { submitQuestion } },
      { provide: ToastService, useValue: { show } },
    ],
  });
  const f = TestBed.createComponent(ProductQuestionFormComponent);
  f.componentRef.setInput('product', { id: 7, name: 'Lenovo ThinkPad E16', sku: 'AX-1008' });
  f.detectChanges();
  return { f, el: f.nativeElement as HTMLElement, submitQuestion, show };
}

function type(el: HTMLElement, selector: string, value: string): void {
  const input = el.querySelector<HTMLInputElement>(selector)!;
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

const fill = (el: HTMLElement) => {
  type(el, '[formcontrolname=name]', 'Иван Петров');
  type(el, '[formcontrolname=email]', 'ivan@example.com');
  type(el, '[formcontrolname=message]', 'Има ли наличност?');
};

const send = async (
  f: { detectChanges(): void; whenStable(): Promise<unknown> },
  el: HTMLElement,
) => {
  el.querySelector('form')!.dispatchEvent(new Event('submit'));
  await f.whenStable();
  f.detectChanges();
};

describe('ProductQuestionFormComponent', () => {
  it('shows the product name and code and the initial status', () => {
    const { el } = setup();
    expect(el.querySelector('.question-product')!.textContent).toContain('Lenovo ThinkPad E16');
    expect(el.querySelector('.question-product')!.textContent).toContain('Код: AX-1008');
    expect(el.querySelector('[role=status]')!.textContent).toBe(
      'Полетата без „по избор“ са задължителни.',
    );
  });

  it('does not send an invalid form', async () => {
    const { f, el, submitQuestion } = setup();
    await send(f, el);
    expect(submitQuestion).not.toHaveBeenCalled();
    expect(el.querySelectorAll('astex-field .error').length).toBeGreaterThan(0);
  });

  it('posts product_id, then resets, says thanks and shows the toast', async () => {
    const { f, el, submitQuestion, show } = setup();
    submitQuestion.mockResolvedValue({ number: 'RQ-1', kind: 'question' });
    fill(el);
    await send(f, el);
    expect(submitQuestion.mock.calls[0][0]).toMatchObject({
      product_id: 7,
      email: 'ivan@example.com',
      message: 'Има ли наличност?',
      website: '',
    });
    expect(el.querySelector<HTMLInputElement>('[formcontrolname=name]')!.value).toBe('');
    expect(el.querySelector('[role=status]')!.textContent).toBe('Благодарим! Въпросът е приет.');
    expect(show).toHaveBeenCalledWith('Въпросът е приет.');
  });

  it('shows a server failure in the status line', async () => {
    const { f, el, submitQuestion } = setup();
    submitQuestion.mockRejectedValue(
      new ApiError(422, 'x', { product_id: ['Продуктът не е наличен.'] }),
    );
    fill(el);
    await send(f, el);
    expect(el.querySelector('[role=status]')!.textContent).toBe('Продуктът не е наличен.');
  });
});
