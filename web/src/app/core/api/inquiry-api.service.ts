import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from './api.service';

/** What the lead-form endpoints answer: the number to quote and the kind (`quote`, `website`, `question`, `contact`). */
export interface InquiryResult {
  number: string;
  kind: string;
}

export interface QuoteInquiryBody {
  name: string;
  company: string;
  email: string;
  phone: string;
  message: string;
  /** Honeypot: people never fill it. */
  website: string;
}

export interface WebsiteInquiryBody {
  name: string;
  company: string;
  email: string;
  phone: string;
  site_type: 'card' | 'site' | 'shop' | 'other';
  message: string;
  website: string;
}

/**
 * Typed calls to `POST /api/inquiries/*` (general plan §7). The quote endpoint converts the visitor's quote list;
 * the others (website, question, contact) are added by the tasks that build their forms. Failures reject with an
 * `ApiError`: 422 carries `errors` per field, 429 the «Твърде много опити…» message.
 */
@Injectable({ providedIn: 'root' })
export class InquiryApi {
  private readonly api = inject(ApiService);

  submitQuote(body: QuoteInquiryBody): Promise<InquiryResult> {
    return firstValueFrom(this.api.post<InquiryResult>('/api/inquiries/quote', body));
  }

  submitWebsite(body: WebsiteInquiryBody): Promise<InquiryResult> {
    return firstValueFrom(this.api.post<InquiryResult>('/api/inquiries/website', body));
  }
}
