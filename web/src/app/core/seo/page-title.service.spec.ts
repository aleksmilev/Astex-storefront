import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { PageTitleService } from './page-title.service';

describe('PageTitleService', () => {
  it('formats the title as "Astex – {page}"', () => {
    TestBed.inject(PageTitleService).set('Начална страница');
    expect(TestBed.inject(Title).getTitle()).toBe('Astex – Начална страница');
  });

  it('falls back to "Astex" for an empty page name', () => {
    TestBed.inject(PageTitleService).set('');
    expect(TestBed.inject(Title).getTitle()).toBe('Astex');
  });
});
