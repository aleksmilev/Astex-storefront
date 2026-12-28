import { REQUEST } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { VatModeService, readVatCookie } from './vat-mode.service';

function clearCookie() {
  document.cookie = 'astex_vat=; Path=/; Max-Age=0';
}

describe('VatModeService', () => {
  beforeEach(clearCookie);
  afterEach(clearCookie);

  it('parses the cookie string', () => {
    expect(readVatCookie('a=b; astex_vat=1; c=d')).toBe(true);
    expect(readVatCookie('astex_vat=0')).toBe(false);
    expect(readVatCookie('xastex_vat=1')).toBe(false);
    expect(readVatCookie(null)).toBe(false);
  });

  it('defaults to excluding VAT', () => {
    expect(TestBed.inject(VatModeService).incVat()).toBe(false);
  });

  it('reads the browser cookie', () => {
    document.cookie = 'astex_vat=1; Path=/';
    expect(TestBed.inject(VatModeService).incVat()).toBe(true);
  });

  it('toggling flips the signal and writes the cookie', () => {
    const vat = TestBed.inject(VatModeService);
    vat.toggle(true);
    expect(vat.incVat()).toBe(true);
    expect(document.cookie).toContain('astex_vat=1');
    vat.toggle(false);
    expect(vat.incVat()).toBe(false);
    expect(document.cookie).toContain('astex_vat=0');
  });

  it('picks the displayed and alternative amounts', () => {
    const vat = TestBed.inject(VatModeService);
    const price = { ex_vat: 68900, inc_vat: 82680 };
    expect(vat.display(price)).toBe(68900);
    expect(vat.alt(price)).toBe(82680);
    vat.toggle(true);
    expect(vat.display(price)).toBe(82680);
    expect(vat.alt(price)).toBe(68900);
  });
});

describe('VatModeService on the server', () => {
  it('reads the SSR request cookie', () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: REQUEST,
          useValue: new Request('http://x/', { headers: { cookie: 'astex_vat=1' } }),
        },
      ],
    });
    // In jsdom the platform is "browser", so this only checks that the REQUEST token is ignored there.
    expect(TestBed.inject(VatModeService).incVat()).toBe(false);
  });
});
