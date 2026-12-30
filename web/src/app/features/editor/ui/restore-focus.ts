/**
 * Gives focus back after an editor dialog closed: to the element that opened it, or, when a re-render replaced
 * it, to the pencil that stands for the same thing (`data-pencil="group:home.hero"`).
 */
export function restoreFocus(doc: Document, opener: Element | null, pencilKey: string): void {
  setTimeout(() => {
    const target =
      opener instanceof HTMLElement && opener.isConnected
        ? opener
        : doc.querySelector<HTMLElement>(`[data-pencil="${CSS.escape(pencilKey)}"]`);
    target?.focus();
  });
}
