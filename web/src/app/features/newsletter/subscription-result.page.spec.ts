import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SubscriptionResultPage } from './subscription-result.page';

@Component({
  selector: 'astex-test-host',
  imports: [SubscriptionResultPage],
  template: '<astex-subscription-result-page [status]="status" />',
})
class HostComponent {
  status: string | undefined;
}

function render(status?: string): HTMLElement {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(HostComponent);
  fixture.componentInstance.status = status;
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('SubscriptionResultPage', () => {
  const cases: [string | undefined, string, string][] = [
    ['confirmed', 'Абонаментът е потвърден', 'Ще получавате оферти и нови цени по имейл.'],
    ['unsubscribed', 'Абонаментът е прекратен', 'Няма да получавате повече имейли от бюлетина.'],
    [
      'invalid',
      'Връзката е невалидна или изтекла',
      'Опитайте да се абонирате отново от формата в долната част на сайта.',
    ],
    [
      undefined,
      'Връзката е невалидна или изтекла',
      'Опитайте да се абонирате отново от формата в долната част на сайта.',
    ],
    [
      'whatever',
      'Връзката е невалидна или изтекла',
      'Опитайте да се абонирате отново от формата в долната част на сайта.',
    ],
  ];

  it.each(cases)('status %s', (status, title, text) => {
    TestBed.resetTestingModule();
    const el = render(status);
    expect(el.querySelector('h1')?.textContent).toBe(title);
    expect(el.querySelector('p')?.textContent).toBe(text);
    const home = el.querySelector('a[href="/"].btn, a[astexbtn][href="/"], .page > a[href="/"]');
    expect(home?.textContent).toContain('Към началната страница');
  });
});
