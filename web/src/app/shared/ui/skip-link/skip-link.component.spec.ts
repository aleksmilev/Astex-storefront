import { TestBed } from '@angular/core/testing';
import { SkipLinkComponent } from './skip-link.component';

describe('SkipLinkComponent', () => {
  it('moves focus to #main-content', () => {
    const main = document.createElement('main');
    main.id = 'main-content';
    main.tabIndex = -1;
    document.body.append(main);

    const fixture = TestBed.createComponent(SkipLinkComponent);
    fixture.detectChanges();
    const link = (fixture.nativeElement as HTMLElement).querySelector('a')!;
    expect(link.textContent).toBe('Към основното съдържание');
    link.click();
    expect(document.activeElement).toBe(main);
    main.remove();
  });
});
