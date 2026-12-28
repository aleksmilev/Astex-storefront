/** Two-form Bulgarian plural: `plural(1, 'продукт', 'продукта')` → "1 продукт". */
export function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}
