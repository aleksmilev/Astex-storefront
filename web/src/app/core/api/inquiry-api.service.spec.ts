import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { HTTP_PROVIDERS } from '../../data/basket.testing';
import { InquiryApi } from './inquiry-api.service';

describe('InquiryApi', () => {
  it('posts the quote request to /api/inquiries/quote and returns the number', async () => {
    TestBed.configureTestingModule({ providers: HTTP_PROVIDERS });
    const http = TestBed.inject(HttpTestingController);
    const result = TestBed.inject(InquiryApi).submitQuote({
      name: 'A',
      company: '',
      email: 'a@b.bg',
      phone: '0888123456',
      message: '',
      website: '',
    });
    await vi.waitFor(() => http.expectOne('/sanctum/csrf-cookie').flush(''));
    await vi.waitFor(() =>
      http
        .expectOne({ method: 'POST', url: '/api/inquiries/quote' })
        .flush({ number: 'RQ-1', kind: 'quote' }),
    );
    expect(await result).toEqual({ number: 'RQ-1', kind: 'quote' });
  });
});
