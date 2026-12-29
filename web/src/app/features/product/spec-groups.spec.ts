import { buildSpecGroups, paragraphs } from './spec-groups';
import { ProductDetail } from './product.model';

type P = Pick<ProductDetail, 'brand' | 'sku' | 'warranty' | 'spec_lines' | 'spec_table'>;

const attributes = [
  { group: null, rows: [{ label: 'Марка', value: 'Lenovo' }] },
  {
    group: 'Основни',
    rows: [
      { label: 'Процесор', value: 'Intel Core Ultra 5' },
      { label: 'Памет (RAM)', value: '16 GB' },
    ],
  },
  {
    group: 'Свързаност и корпус',
    rows: [
      { label: 'Тегло', value: '1,81 кг' },
      { label: 'Камера', value: 'Да' },
    ],
  },
  { group: null, rows: [{ label: null, value: 'Core Ultra 5 125U' }] },
  { group: null, rows: [{ label: 'Гаранция / срок', value: '36 месеца' }] },
];

const base: P = {
  brand: { name: 'Lenovo', slug: 'lenovo' },
  sku: 'AX-1001',
  warranty: '36 месеца',
  spec_lines: ['Core Ultra 5 125U', '16 GB RAM'],
  spec_table: attributes,
};

describe('buildSpecGroups', () => {
  it('puts "Общи" first, then the attribute groups in the API order, without the spec lines', () => {
    const groups = buildSpecGroups(base);
    expect(groups.map((g) => g.title)).toEqual(['Общи', 'Основни', 'Свързаност и корпус']);
    expect(groups[0].rows).toEqual([
      { label: 'Марка', value: 'Lenovo' },
      { label: 'Продуктов код', value: 'AX-1001' },
      { label: 'Гаранция / срок', value: '36 месеца' },
    ]);
    expect(groups[1].rows[0]).toEqual({ label: 'Процесор', value: 'Intel Core Ultra 5' });
    expect(groups[2].rows[1]).toEqual({ label: 'Камера', value: 'Да' });
  });

  it('falls back to "Характеристики" with the spec lines when there are no attributes', () => {
    const groups = buildSpecGroups({
      ...base,
      spec_table: [attributes[0], attributes[3], attributes[4]],
    });
    expect(groups.map((g) => g.title)).toEqual(['Общи', 'Характеристики']);
    expect(groups[1].rows).toEqual([
      { label: null, value: 'Core Ultra 5 125U' },
      { label: null, value: '16 GB RAM' },
    ]);
  });

  it('shows "Уточнява се" for a missing warranty and skips a missing brand', () => {
    const groups = buildSpecGroups({
      ...base,
      brand: null,
      warranty: null,
      spec_lines: [],
      spec_table: [],
    });
    expect(groups).toEqual([
      {
        title: 'Общи',
        rows: [
          { label: 'Продуктов код', value: 'AX-1001' },
          { label: 'Гаранция / срок', value: 'Уточнява се' },
        ],
      },
    ]);
  });
});

describe('paragraphs', () => {
  it('splits on blank lines and keeps single newlines as line breaks', () => {
    expect(paragraphs('Първи ред\nвтори ред\n\nВтори абзац\n \nТрети')).toEqual([
      ['Първи ред', 'втори ред'],
      ['Втори абзац'],
      ['Трети'],
    ]);
  });

  it('returns nothing for blank text', () => {
    expect(paragraphs('  \n \n')).toEqual([]);
  });
});
