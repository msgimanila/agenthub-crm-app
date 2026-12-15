// Extra details for a contact: first name, lead score, source, short details, WhatsApp and Telegram,
// social media accounts and purchases. Relative imports only, so the tests can run with plain Node.

export const SOCIAL_KEYS = ["linkedin", "facebook", "instagram", "x", "tiktok"] as const;
export type SocialKey = (typeof SOCIAL_KEYS)[number];

export type Purchase = { date: string | null; item: string; amount: number | null };

export type DetailFields = {
  first_name: string | null;
  lead_score: number | null;
  source: string | null;
  summary: string | null;
  whatsapp: string | null;
  telegram: string | null;
  social: Partial<Record<SocialKey, string>>;
  purchases: Purchase[];
};

export type RawInput = Partial<Record<string, string>>;
export type DetailResult = { ok: true; value: DetailFields } | { ok: false; error: string };
export type PurchaseResult = { ok: true; value: Purchase[] } | { ok: false; error: string };

export const MAX_PURCHASES = 100;
const MAX_SOCIAL = 200;
const fail = (error: string) => ({ ok: false as const, error });

/**
 * Reads purchases, one per line, as "date | item | amount". The date and amount are optional.
 * Two parts are read as "item | amount"; one part is read as the item alone.
 */
export function parsePurchases(text: string): PurchaseResult {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length > MAX_PURCHASES) return fail(`Use at most ${MAX_PURCHASES} purchases.`);

  const value: Purchase[] = [];
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i].split("|").map((p) => p.trim());
    if (parts.length > 3) return fail(`Purchase line ${i + 1} has too many "|" separators. Use: date | item | amount.`);
    const [dateText, itemText, amountText] =
      parts.length === 3 ? parts : parts.length === 2 ? ["", parts[0], parts[1]] : ["", parts[0], ""];

    if (dateText && !/^\d{4}-\d{2}-\d{2}$/.test(dateText)) {
      return fail(`Purchase line ${i + 1}: the date must look like 2026-01-15.`);
    }
    if (!itemText) return fail(`Purchase line ${i + 1}: add what was bought.`);
    if (itemText.length > 200) return fail(`Purchase line ${i + 1}: the item is too long (at most 200 characters).`);

    let amount: number | null = null;
    if (amountText) {
      const n = Number(amountText.replace(/,/g, ""));
      if (!Number.isFinite(n) || n < 0) return fail(`Purchase line ${i + 1}: the amount must be a number.`);
      amount = n;
    }
    value.push({ date: dateText || null, item: itemText, amount });
  }
  return { ok: true, value };
}

/** Checks the extra details from the edit form. Empty fields become null. */
export function parseDetails(raw: RawInput): DetailResult {
  const get = (key: string) => (raw[key] ?? "").trim();

  const limits: [string, number, string][] = [
    ["first_name", 100, "First name"],
    ["source", 100, "Source"],
    ["summary", 300, "Short details"],
    ["whatsapp", 60, "WhatsApp"],
    ["telegram", 60, "Telegram"],
  ];
  for (const [key, max, label] of limits) {
    if (get(key).length > max) return fail(`${label} is too long (at most ${max} characters).`);
  }

  const score = get("lead_score");
  let lead_score: number | null = null;
  if (score) {
    const n = Number(score);
    if (!/^\d{1,3}$/.test(score) || n > 100) return fail("Lead score must be a whole number from 0 to 100.");
    lead_score = n;
  }

  const social: Partial<Record<SocialKey, string>> = {};
  for (const key of SOCIAL_KEYS) {
    const v = get(`social_${key}`);
    if (v.length > MAX_SOCIAL) return fail(`The ${key} account is too long (at most ${MAX_SOCIAL} characters).`);
    if (v) social[key] = v;
  }

  const purchases = parsePurchases(raw.purchases ?? "");
  if (!purchases.ok) return purchases;

  return {
    ok: true,
    value: {
      first_name: get("first_name") || null,
      lead_score,
      source: get("source") || null,
      summary: get("summary") || null,
      whatsapp: get("whatsapp") || null,
      telegram: get("telegram") || null,
      social,
      purchases: purchases.value,
    },
  };
}

/** Writes a purchase back into the edit box, always in the three-part form so it reads back the same way. */
export function purchaseToLine(p: Purchase): string {
  return `${p.date ?? ""} | ${p.item} | ${p.amount ?? ""}`;
}
