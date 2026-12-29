import { Card } from '../../data/baskets.api';
import { Pack } from '../../data/pack.model';

export type HomeSectionKey = 'hero' | 'strip' | 'top' | 'info' | 'packs' | 'promo' | 'how';

export interface HomeSection {
  key: HomeSectionKey;
  visible: boolean;
}

/** `GET /api/home`: the admin-defined section order plus the product lists and visible packs. */
export interface HomeData {
  sections: HomeSection[];
  featured: Card[];
  popular: Card[];
  packs: Pack[];
}
