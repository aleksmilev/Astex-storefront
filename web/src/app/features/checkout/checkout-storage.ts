import { DeliveryMethod } from '../../core/api/checkout-api.service';

export const CHECKOUT_DRAFT_KEY = 'astex-checkout-draft';
export const LAST_ORDER_KEY = 'astex-last-order';

/** The form values kept across an accidental reload. The terms checkbox is never kept. */
export interface CheckoutDraft {
  name: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  delivery_method: DeliveryMethod;
  company: string;
  eik: string;
  notes: string;
}

export const DRAFT_FIELDS: readonly (keyof CheckoutDraft)[] = [
  'name',
  'email',
  'phone',
  'city',
  'address',
  'delivery_method',
  'company',
  'eik',
  'notes',
];

/** The order the confirmation page can reload after a refresh (the token expires after two hours). */
export interface LastOrder {
  number: string;
  token: string;
}

function read<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be unavailable or full: both are conveniences only.
  }
}

function remove(key: string): void {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export const draftStore = {
  load(): Partial<CheckoutDraft> | null {
    const draft = read<Record<string, unknown>>(CHECKOUT_DRAFT_KEY);
    if (!draft || typeof draft !== 'object') return null;
    const clean: Record<string, string> = {};
    for (const key of DRAFT_FIELDS) {
      if (typeof draft[key] === 'string') clean[key] = draft[key];
    }
    if (clean['delivery_method'] !== 'delivery' && clean['delivery_method'] !== 'pickup') {
      delete clean['delivery_method'];
    }
    return clean as Partial<CheckoutDraft>;
  },
  save: (draft: CheckoutDraft) => write(CHECKOUT_DRAFT_KEY, draft),
  clear: () => remove(CHECKOUT_DRAFT_KEY),
};

export const lastOrderStore = {
  load(): LastOrder | null {
    const v = read<Partial<LastOrder>>(LAST_ORDER_KEY);
    return v && typeof v.number === 'string' && typeof v.token === 'string'
      ? { number: v.number, token: v.token }
      : null;
  },
  save: (order: LastOrder) => write(LAST_ORDER_KEY, order),
  clear: () => remove(LAST_ORDER_KEY),
};
