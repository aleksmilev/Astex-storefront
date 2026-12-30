// The demo's notices and sample data must not reach the storefront (segment 16 rule 18).
// The API side is checked by api/tests/Feature/NoDemoStringsTest.php. Specs are skipped (they may assert absence).
// Run: npm run check:demo
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const PATTERNS = [
  'Демонстрац',
  'демо',
  'симулир',
  'примерн',
  'Примерна Фирма',
  'Иван Петров',
  'лв.',
  'astex.example',
  '000000000',
];

// path (relative to web/) → patterns that are fine there, with the reason.
const ALLOWED = {
  // "Съдържанието на пакетите е примерно и се уточнява по задание": a true statement, not a demo notice.
  'src/app/features/websites/websites-page.component.ts': ['примерн'],
};

const root = process.cwd();

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      yield* files(path);
    } else if (/\.(ts|html|css|json|svg)$/.test(name) && !name.endsWith('.spec.ts')) {
      yield path;
    }
  }
}

const hits = [];
for (const dir of ['src', 'public']) {
  for (const file of files(join(root, dir))) {
    const rel = relative(root, file);
    const text = readFileSync(file, 'utf8').toLowerCase();
    for (const pattern of PATTERNS) {
      if (text.includes(pattern.toLowerCase()) && !(ALLOWED[rel] ?? []).includes(pattern)) {
        hits.push(`${rel}: ${pattern}`);
      }
    }
  }
}

if (hits.length) {
  console.error('Demo strings found in the storefront:\n' + hits.join('\n'));
  process.exit(1);
}
console.log('No demo strings in web/src and web/public.');
