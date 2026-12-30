import { expect } from "@playwright/test";
import { MAILPIT } from "./env";

export interface Mail {
  ID: string;
  Subject: string;
  Created: string;
  To: { Address: string }[];
}

/** Waits for a message to `to` (optionally whose subject contains `subject`) and returns it with its text and links. */
export async function waitForMail(
  to: string,
  subject?: string,
): Promise<Mail & { Text: string; HTML: string }> {
  let found: Mail | undefined;
  await expect
    .poll(
      async () => {
        const res = await fetch(
          `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`,
        );
        const body = (await res.json()) as { messages: Mail[] };
        found = body.messages.find(
          (m) => !subject || m.Subject.includes(subject),
        );
        return !!found;
      },
      {
        timeout: 30_000,
        message: `no mail to ${to}${subject ? ` with "${subject}"` : ""}`,
      },
    )
    .toBe(true);
  const res = await fetch(`${MAILPIT}/api/v1/message/${found!.ID}`);
  return { ...found!, ...(await res.json()) };
}

/** First link in the mail body that contains `part` (e.g. `/abonament` or `/reset`). */
export function linkIn(
  mail: { Text: string; HTML: string },
  part: string,
): string {
  const all =
    `${mail.HTML}\n${mail.Text}`.match(/https?:\/\/[^\s"'<>)\]]+/g) ?? [];
  const link = all
    .map((l) => l.replace(/&amp;/g, "&"))
    .find((l) => l.includes(part));
  if (!link) throw new Error(`no link containing "${part}" in the mail`);
  return link;
}

/** A unique address for a test, so mails of different runs never mix. */
export function uniqueEmail(label: string): string {
  return `${label}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@e2e.astex.local`;
}
