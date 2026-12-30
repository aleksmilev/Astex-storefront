import { restoreFocus } from './restore-focus';

describe('restoreFocus', () => {
  afterEach(() => (document.body.innerHTML = ''));

  it('refocuses the opener when it still exists', async () => {
    document.body.innerHTML = '<button id="a">a</button>';
    const opener = document.getElementById('a')!;
    restoreFocus(document, opener, 'group:x');
    await new Promise((r) => setTimeout(r));
    expect(document.activeElement).toBe(opener);
  });

  it('falls back to the pencil with the same key when the opener was re-rendered', async () => {
    document.body.innerHTML = '<button id="old">old</button>';
    const opener = document.getElementById('old')!;
    opener.remove();
    document.body.innerHTML = '<button id="new" data-pencil="group:home.hero">new</button>';
    restoreFocus(document, opener, 'group:home.hero');
    await new Promise((r) => setTimeout(r));
    expect(document.activeElement).toBe(document.getElementById('new'));
  });

  it('does nothing when neither exists', async () => {
    restoreFocus(document, null, 'group:none');
    await new Promise((r) => setTimeout(r));
    expect(document.activeElement).toBe(document.body);
  });
});
