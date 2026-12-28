/**
 * Display formatting of integer EUR cents, identical to the demo's money() and to PHP App\Support\Money::format:
 * decimal comma, always 2 decimals, a plain space (U+0020) as thousands separator even for 4 digits, " €" suffix.
 * Integer math on purpose: Intl bg-BG does not group 4-digit numbers and can emit non-breaking spaces.
 */
export function moneyCents(cents: number): string {
  const abs = Math.abs(Math.round(cents));
  const whole = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const fraction = (abs % 100).toString().padStart(2, '0');
  return `${cents < 0 ? '-' : ''}${whole},${fraction} €`;
}

/** Alias kept for readability where a price object is formatted: `money(price.ex_vat)`. */
export const money = moneyCents;

/** Label of the VAT mode: prices "с ДДС" (incl. VAT) or "без ДДС" (excl. VAT). */
export function vatLabel(incVat: boolean): string {
  return incVat ? 'с ДДС' : 'без ДДС';
}
