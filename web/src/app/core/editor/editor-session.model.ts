/** `GET /api/editor/session` for a signed-in admin. */
export interface EditorSession {
  admin: { id: number; name: string };
  urls: {
    panel: string;
    account: string;
    logout: string;
    /** Contains `{id}`. */
    product_edit: string;
    /** Contains `{id}`. */
    category_edit: string;
  };
}

export interface EditorSessionResponse {
  admin: EditorSession['admin'] | null;
  urls?: EditorSession['urls'];
}

/** What `mountEditor()` returns: the bootstrap calls `destroy()` when the admin session ends. */
export interface EditorHandle {
  destroy(): void;
}

export const PREVIEW_KEY = 'astex-admin-preview';
