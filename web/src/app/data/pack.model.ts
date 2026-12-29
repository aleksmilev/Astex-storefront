/** A ready office pack from `GET /api/packs` and `GET /api/home` (api: PackResource). */
export interface Pack {
  id: number;
  title: string;
  seats: string;
  image: { url: string; alt: string } | null;
  items: string[];
  note: string;
  cta_label: string;
}
