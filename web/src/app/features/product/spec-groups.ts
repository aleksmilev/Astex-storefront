import { ProductDetail } from './product.model';

export interface SpecDisplayGroup {
  title: string;
  /** A row without a label is a free spec line (full-width value). */
  rows: { label: string | null; value: string }[];
}

export const WARRANTY_UNKNOWN = 'Уточнява се';

/**
 * The groups of the specification panel (segment 10 rule 14): "Общи" (brand, code, warranty), then one group per
 * attribute `spec_group` as the API built it (values are already formatted with unit and Да/Не), or, when the
 * product has no attribute values, "Характеристики" with the free spec lines.
 */
export function buildSpecGroups(
  p: Pick<ProductDetail, 'brand' | 'sku' | 'warranty' | 'spec_lines' | 'spec_table'>,
): SpecDisplayGroup[] {
  const general: SpecDisplayGroup = { title: 'Общи', rows: [] };
  if (p.brand) {
    general.rows.push({ label: 'Марка', value: p.brand.name });
  }
  general.rows.push({ label: 'Продуктов код', value: p.sku });
  general.rows.push({ label: 'Гаранция / срок', value: p.warranty?.trim() || WARRANTY_UNKNOWN });

  const attributeGroups = p.spec_table
    .filter((g) => g.group !== null && g.rows.length > 0)
    .map((g): SpecDisplayGroup => ({ title: g.group as string, rows: g.rows }));

  if (attributeGroups.length > 0) {
    return [general, ...attributeGroups];
  }
  const lines = p.spec_lines.filter((l) => l.trim() !== '');
  return lines.length > 0
    ? [general, { title: 'Характеристики', rows: lines.map((value) => ({ label: null, value })) }]
    : [general];
}

/** Description text as paragraphs (blank-line split) of lines (single newlines become `<br>`). */
export function paragraphs(text: string): string[][] {
  return text
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l !== ''),
    )
    .filter((lines) => lines.length > 0);
}
