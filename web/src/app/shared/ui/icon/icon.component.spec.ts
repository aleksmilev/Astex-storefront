import { TestBed } from '@angular/core/testing';
import { IconComponent } from './icon.component';
import { ICONS } from './icons';

function render(name: string, size?: number) {
  const fixture = TestBed.createComponent(IconComponent);
  fixture.componentRef.setInput('name', name);
  if (size) fixture.componentRef.setInput('size', size);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('IconComponent', () => {
  it('renders a decorative inline svg with the icon paths', () => {
    const svg = render('cart').querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg.classList.contains('i')).toBe(true);
    expect(svg.querySelectorAll('path').length).toBe(ICONS.cart.paths.length);
    expect(svg.querySelector('path')!.getAttribute('d')).toBe(ICONS.cart.paths[0]);
  });

  it('applies the size', () => {
    const svg = render('heart', 32).querySelector('svg')!;
    expect(svg.style.width).toBe('32px');
    expect(svg.style.height).toBe('32px');
  });

  it('uses the own viewBox and stroke of the logo prompt', () => {
    const svg = render('logo-prompt').querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('0 0 32 28');
    expect(svg.style.strokeWidth).toBe('3');
  });

  it('warns and renders nothing for an unknown name', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const host = render('does-not-exist');
    expect(host.querySelector('svg')).toBeNull();
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });

  it('has every icon the plan names', () => {
    const required = [
      'phone',
      'clock',
      'mail',
      'search',
      'heart',
      'user',
      'cart',
      'menu',
      'chevron-down',
      'chevron-right',
      'close',
      'shield',
      'truck',
      'invoice',
      'tools',
      'support',
      'logo-prompt',
      'laptop',
      'desktop',
      'monitor',
      'printer',
      'peripherals',
      'server',
      'network',
      'ups',
      'security',
      'software',
      'web',
      'services',
      'check',
      'minus',
      'plus',
      'trash',
      'pencil',
      'up',
      'down',
    ];
    for (const n of required) expect(Object.keys(ICONS)).toContain(n);
  });
});
