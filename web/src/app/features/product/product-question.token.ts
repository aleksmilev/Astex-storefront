import { InjectionToken, Type } from '@angular/core';

/** What the product page passes to the question form component as its `product` input. */
export interface ProductQuestionInput {
  id: number;
  name: string;
  sku: string;
}

/**
 * The component rendered inside `#product-question` (inputs: `product: ProductQuestionInput`). Segment 12 provides
 * its question form in the route providers; without it the slot stays empty, so this segment has no form code.
 */
export const PRODUCT_QUESTION_COMPONENT = new InjectionToken<Type<unknown> | null>(
  'PRODUCT_QUESTION_COMPONENT',
  { providedIn: 'root', factory: () => null },
);
