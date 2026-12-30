/** `GET /api/editor/registry`: one editable group of site content. */
export interface RegistryField {
  key: string;
  label: string;
  type: 'text' | 'long' | 'tel' | 'email' | 'url';
  max: number;
  value: string;
  default: string;
}

export interface RegistryHeading {
  heading: string;
}

export interface RegistryImageValue {
  url: string;
  path: string;
  alt: string;
}

export interface RegistryImage {
  key: string;
  label: string;
  value: RegistryImageValue;
  default: RegistryImageValue;
}

export interface RegistryGroup {
  id: string;
  title: string;
  /** `null` = shared (every page), `home`, `info.contact`. */
  page: string | null;
  fields: (RegistryField | RegistryHeading)[];
  images: RegistryImage[];
  overridden: boolean;
}
