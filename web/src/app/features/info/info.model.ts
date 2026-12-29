export interface InfoSection {
  heading: string;
  html: string;
}

export interface InfoPageData {
  key: string;
  slug: string;
  title: string;
  lead: string;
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
