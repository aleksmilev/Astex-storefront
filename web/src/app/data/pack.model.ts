/** A ready office pack from `GET /api/packs` and `GET /api/home` (api: PackResource). */
export interface Pack {
  id: number;
  title: string;
  seats: string;
  /** `url` is the large variant, `card` the 480 px one (the card's `src`, `url` is in its `srcset`). */
  image: { url: string; card?: string; alt: string } | null;
  items: string[];
  note: string;
  cta_label: string;
}
