import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ConfirmationPanelComponent } from './confirmation-panel.component';

describe('ConfirmationPanelComponent', () => {
  it('renders the texts, links the button and focuses the heading', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const f = TestBed.createComponent(ConfirmationPanelComponent);
    f.componentRef.setInput('title', 'Запитването е прието');
    f.componentRef.setInput('number', 'RQ-1');
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    document.body.append(el);
    expect(el.textContent).toContain('Номер: RQ-1');
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/');
    f.componentInstance.focusHeading();
    expect(document.activeElement).toBe(el.querySelector('h2'));
    el.remove();
  });
});
