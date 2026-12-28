/*
 * Exports the demo catalog (demo/catalog.js + demo/cms-core.js) to demo-catalog.json, so the seeders
 * never execute demo JavaScript. Plain Node, no dependencies. Run from the repository root, with a
 * throwaway container, because the dev `web` container only mounts web/:
 *
 *   docker run --rm -v "$PWD":/repo -w /repo node:24-bookworm-slim node api/database/seeders/data/export-demo-catalog.mjs
 *
 * The output is deterministic (fixed key order), so rerunning it must produce an identical file.
 * Dead demo fields `markup` and `photo` are dropped on purpose.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';

const demo = new URL('../../../../demo/', import.meta.url);
const out = new URL('demo-catalog.json', import.meta.url);

const sandbox = { console };
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const file of ['catalog.js', 'cms-core.js']) {
  vm.runInContext(readFileSync(new URL(file, demo), 'utf8'), sandbox, { filename: file });
}

const { CATALOG, PACKS } = sandbox.window;
const { baseModel, parsePack, BASE_OPTIONS } = sandbox.CMS;

const fileName = (src) => src.split('/').pop();

const products = CATALOG.map((p) => {
  const m = baseModel(p);
  return {
    sku: p.id,
    name: m.name,
    category: m.category,
    brand: m.brand,
    spec_lines: m.specs.map((s) => s.value),
    price: p.price,
    promo: !!p.promo,
    in_stock: !!p.stock,
    warranty: m.warranty,
    description: m.description,
    image: fileName(m.image.src),
    image_alt: m.image.alt,
  };
});

const options = {};
for (const [sku, groups] of Object.entries(BASE_OPTIONS)) {
  options[sku] = groups.map((g) => ({
    label: g.label,
    choices: g.choices.map((c) => ({ label: c.label, extra_cents: c.extraCents })),
  }));
}

const packs = PACKS.map((raw) => {
  const p = parsePack(raw);
  return {
    key: p.id,
    name: p.name,
    title: p.title,
    seats: p.seats,
    image: fileName(p.image.src),
    image_alt: p.image.alt,
    items: p.items,
    note: p.note,
    cta_label: p.cta,
  };
});

writeFileSync(out, JSON.stringify({ products, options, packs }, null, 2) + '\n');
console.log(`products: ${products.length}, packs: ${packs.length}, option sets: ${Object.keys(options).length}`);
