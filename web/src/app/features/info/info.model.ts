export interface InfoSection {
  heading: string;
  html: string;
}

export interface InfoPageData {
  key: string;
  slug: string;
  title: string;
  lead: string;
  /** A draft awaiting legal review: the page shows a notice (flag in the admin, segment 16). */
  needs_legal_review?: boolean;
  photo: { url: string; alt: string } | null;
  sections: InfoSection[];
}

export interface InfoNavGroup {
  name: string;
  pages: { key: string; slug: string; title: string }[];
}

/** What the route resolver hands to the page: `page` is `null` for an unknown slug (the page shows the 404). */
export interface InfoRouteData {
  page: InfoPageData | null;
  nav: InfoNavGroup[];
}
