/** The registry field facts a value is checked against. */
export interface FieldRule {
  label: string;
  type?: string;
  max: number;
}

/**
 * The demo `check()` (demo/admin/js/editor.js), in the same order and with the same messages as the server's
 * ContentFieldValidator, which stays authoritative. Returns the first error or `null`.
 */
export function validateField(field: FieldRule, raw: string): string | null {
  const value = raw.trim();
  const { label } = field;
  if (!value) {
    return `Попълнете „${label}“.`;
  }
  if (value.length > field.max) {
    return `„${label}“ е твърде дълго.`;
  }
  if (field.type === 'email' && !/^\S+@\S+\.\S+$/.test(value)) {
    return `Въведете валиден имейл за „${label}“.`;
  }
  if (field.type === 'tel' && !/^[0-9 +\-()]{6,20}$/.test(value)) {
    return `Въведете валиден телефон за „${label}“.`;
  }
  if (field.type === 'url' && !/^(https?:|mailto:|tel:|[A-Za-z0-9_\-./?=&%#]+$)/.test(value)) {
    return `Въведете валиден адрес за „${label}“.`;
  }
  return null;
}
