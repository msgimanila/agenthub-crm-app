import type { ToolDef } from "@/lib/agenthub-bridge/src/index";
import {
  agentImportLimit,
  importContacts,
  listCategories,
  normalizeCategory,
  normalizeTags,
  parseContactIds,
  rawFromAgent,
  reviewImport,
  setCategory,
  countContacts,
  tagContacts,
  validateContact,
  getContact,
  updateContact,
  type ContactFields,
  type ContactRecord,
} from "./lib/contacts.ts";
import { parseDetails, purchaseToLine, SOCIAL_KEYS, type RawInput } from "./lib/contact-details.ts";

// The CRM's tools for Agent Hub. Each person sees only their own contacts: every read filters on
// ctx.owner, and every change stores or checks it. Without an owner (a shared key), the tools refuse and touch nothing.
// Descriptions are plain words: the agent chooses a tool from them, so say when to use each one.

export type Db = { from: (table: string) => any };

const MAX_TEXT = 200;
const clean = (v: unknown, max = MAX_TEXT) => (typeof v === "string" ? v.trim().slice(0, max) : "");
/** Escapes the LIKE wildcards so a search for "50%" means that text, not "anything". */
const likeSafe = (v: string) => v.replace(/[\\%_]/g, (c) => `\\${c}`);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NO_OWNER = {
  message: "This connection is not linked to a person, so there are no contacts to use. Ask for a key for your account.",
};

const CONTACT_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TEXT_FIELDS = [
  "name", "first_name", "email", "phone", "whatsapp", "telegram", "website", "company", "job_title",
  "street", "city", "region", "postal_code", "country", "source", "summary", "notes", "category",
] as const;

const scalarText = (v: unknown) => (v === null || v === undefined ? "" : String(v).trim());
const listText = (v: unknown) => (Array.isArray(v) ? v.map(scalarText).join(";") : scalarText(v));

/** Turns a saved contact back into the text form that the validators read, so an update only changes what was given. */
function recordToRaw(c: ContactRecord): RawInput {
  const raw: RawInput = {
    email: c.email ?? "",
    website: c.website ?? "",
    tags: c.tags.join(";"),
    lead_score: c.lead_score === null ? "" : String(c.lead_score),
    purchases: c.purchases.map(purchaseToLine).join("\n"),
  };
  for (const key of TEXT_FIELDS) raw[key] = (c[key as keyof ContactRecord] as string | null) ?? "";
  for (const key of SOCIAL_KEYS) raw[`social_${key}`] = c.social[key] ?? "";
  return raw;
}

export const crmTools: ToolDef<Db>[] = [
  {
    name: "list_contacts",
    description:
      "List your contacts, newest first, with their ids. Shows up to 50 at a time: use offset to see the next page. To answer how many contacts there are, use count_contacts instead.",
    parameters: {
      type: "object",
      properties: {
        limit: { type: "number", description: "How many contacts to return, 1 to 50. Default 20." },
        offset: { type: "number", description: "How many to skip. Use 0 for the first page, 50 for the next, and so on." },
        category: { type: "string", description: "Only contacts in this category, for example customer." },
      },
    },
    run: async (args, ctx) => {
      if (!ctx.owner) return NO_OWNER;
      const limit = Math.min(Math.max(Math.floor(Number(args.limit ?? 20)) || 20, 1), 50);
      const offset = Math.max(Math.floor(Number(args.offset ?? 0)) || 0, 0);
      let query = ctx.db
        .from("contacts")
        .select("id,name,email,phone,category,created_at")
        .eq("owner_id", ctx.owner)
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);
      const category = normalizeCategory(clean(args.category, 50));
      if (category) query = query.eq("category", category);
      const { data, error } = await query;
      if (error) throw error;
      return data;
    },
  },
  {
    name: "find_contact",
    description:
      "Find your contacts whose name contains the text given, with their ids. Use when the person asks about a particular person or company.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Part of a name to look for." },
        limit: { type: "number", description: "How many to return, 1 to 50. Default 20." },
        offset: { type: "number", description: "How many to skip, for the next page." },
      },
      required: ["query"],
    },
    run: async (args, ctx) => {
      if (!ctx.owner) return NO_OWNER;
      const query = clean(args.query, 100);
      if (!query) return { message: "Tell me a name or part of a name to search for." };
      const limit = Math.min(Math.max(Math.floor(Number(args.limit ?? 20)) || 20, 1), 50);
      const offset = Math.max(Math.floor(Number(args.offset ?? 0)) || 0, 0);
      const { data, error } = await ctx.db
        .from("contacts")
        .select("id,name,email,phone,category,created_at")
        .eq("owner_id", ctx.owner)
        .ilike("name", `%${likeSafe(query)}%`)
        .range(offset, offset + limit - 1);
      if (error) throw error;
      return data;
    },
  },
  {
    name: "add_contact",
    description: "Add a new contact to your list. Needs a name; email and phone are optional. Use when the person asks to add or save someone.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "The contact's full name." },
        email: { type: "string", description: "Email address, optional." },
        phone: { type: "string", description: "Phone number, optional." },
      },
      required: ["name"],
    },
    write: true,
    run: async (args, ctx) => {
      if (!ctx.owner) return NO_OWNER;
      const name = clean(args.name);
      if (!name) return { message: "A name is needed to add a contact." };
      const email = clean(args.email, 254);
      if (email && !EMAIL_RE.test(email)) return { message: "That email address does not look right. Add the contact without it, or give a corrected address." };
      const phone = clean(args.phone, 40);
      const { data, error } = await ctx.db
        .from("contacts")
        .insert({ owner_id: ctx.owner, name, email: email || null, phone: phone || null })
        .select("id,name,email,phone")
        .single();
      if (error) throw error;
      return { saved: data };
    },
  },
  {
    name: "import_contacts",
    description:
      "Add several contacts at once from a list. Use when the person gives many contacts, or pastes the rows of a CSV file. " +
      "Each contact needs a name; the other fields are optional. The admin limits how many one request can add, " +
      "so if the list is longer, tell the person and ask them to split it. " +
      "The result gives counts, the items that were skipped and why, and warnings such as a missing email or phone. Report these to the person.",
    parameters: {
      type: "object",
      properties: {
        contacts: {
          type: "array",
          description: "The contacts to add.",
          items: {
            type: "object",
            properties: {
              name: { type: "string", description: "Full name. Required." },
              email: { type: "string" },
              phone: { type: "string" },
              company: { type: "string" },
              job_title: { type: "string" },
              website: { type: "string" },
              street: { type: "string" },
              city: { type: "string" },
              region: { type: "string", description: "Region or state." },
              postal_code: { type: "string" },
              country: { type: "string" },
              category: { type: "string", description: "One group, for example customer, lead or partner." },
              notes: { type: "string" },
              tags: { type: "string", description: "Tags separated by semicolons, for example vip;client." },
            },
            required: ["name"],
          },
        },
      },
      required: ["contacts"],
    },
    write: true,
    run: async (args, ctx) => {
      if (!ctx.owner) return NO_OWNER;
      const list: unknown[] | null = Array.isArray(args.contacts) ? args.contacts : null;
      if (!list || list.length === 0) return { message: "Give a list of contacts to import." };

      const limit = agentImportLimit(process.env.AGENT_IMPORT_MAX_ROWS);
      if (list.length > limit) {
        return {
          message: `An import is limited to ${limit} contacts per request, and this list has ${list.length}. Split it into smaller lists and import each one.`,
        };
      }

      const entries: { item: number; value: ContactFields }[] = [];
      const skipped: { item: number; error: string }[] = [];
      list.forEach((item, i) => {
        const result = validateContact(rawFromAgent(item));
        if (result.ok) entries.push({ item: i + 1, value: result.value });
        else skipped.push({ item: i + 1, error: result.error });
      });
      const warnings = reviewImport(entries);
      const summary = {
        received: list.length,
        without_email: entries.filter((e) => !e.value.email).length,
        without_phone: entries.filter((e) => !e.value.phone).length,
      };
      if (entries.length === 0) return { message: "No contacts were imported.", summary, skipped, warnings };

      const imported = await importContacts(ctx.db, ctx.owner, entries.map((e) => e.value));
      return { imported, summary, skipped, warnings };
    },
  },
  {
    name: "list_categories",
    description:
      "List the categories (groups) used on your contacts, with how many contacts are in each. Use before organizing contacts, or when the person asks about their groups.",
    parameters: { type: "object", properties: {} },
    run: async (_args, ctx) => {
      if (!ctx.owner) return NO_OWNER;
      return { categories: await listCategories(ctx.db, ctx.owner) };
    },
  },
  {
    name: "set_category",
    description:
      "Put contacts into a category (a group such as customer, lead or partner). Pass the ids from find_contact or list_contacts. " +
      "A new name creates a new category. Leave category empty to remove contacts from their category. " +
      "Use when the person asks to group or organize contacts.",
    parameters: {
      type: "object",
      properties: {
        contact_ids: { type: "array", items: { type: "string" }, description: "The contact ids to change." },
        category: { type: "string", description: "The category name. Empty removes the category." },
      },
      required: ["contact_ids"],
    },
    write: true,
    run: async (args, ctx) => {
      if (!ctx.owner) return NO_OWNER;
      const parsed = parseContactIds(args.contact_ids);
      if ("error" in parsed) return { message: parsed.error };
      const raw = typeof args.category === "string" ? args.category : "";
      if (raw.trim().length > 50) return { message: "A category can be at most 50 characters." };
      const category = normalizeCategory(raw);
      const result = await setCategory(ctx.db, ctx.owner, parsed.ids, category);
      return { category, updated: result.updated.length, not_found: result.notFound };
    },
  },
  {
    name: "tag_contacts",
    description:
      "Add or remove tags on contacts. Pass the ids from find_contact or list_contacts, and the tags to add or remove. " +
      "Use when the person asks to mark, label or tag contacts.",
    parameters: {
      type: "object",
      properties: {
        contact_ids: { type: "array", items: { type: "string" }, description: "The contact ids to change." },
        add: { type: "array", items: { type: "string" }, description: "Tags to add." },
        remove: { type: "array", items: { type: "string" }, description: "Tags to remove." },
      },
      required: ["contact_ids"],
    },
    write: true,
    run: async (args, ctx) => {
      if (!ctx.owner) return NO_OWNER;
      const parsed = parseContactIds(args.contact_ids);
      if ("error" in parsed) return { message: parsed.error };
      const toTags = (v: unknown) => normalizeTags(Array.isArray(v) ? v.map(String).join(";") : String(v ?? ""));
      const add = toTags(args.add);
      const remove = toTags(args.remove);
      if (add.length === 0 && remove.length === 0) return { message: "Say which tags to add or remove." };
      const result = await tagContacts(ctx.db, ctx.owner, parsed.ids, add, remove);
      return {
        updated: result.updated.length,
        not_found: result.notFound,
        over_tag_limit: result.overTagLimit,
      };
    },
  },

  {
    name: "get_contact",
    description:
      "Get everything saved for one of your contacts: names, email, phone, WhatsApp, Telegram, website, address, lead score, source, " +
      "short details, notes, social media accounts, purchases, tags, and the dates it was added and last changed. " +
      "Use the id from find_contact or list_contacts.",
    parameters: {
      type: "object",
      properties: { contact_id: { type: "string", description: "The contact id." } },
      required: ["contact_id"],
    },
    run: async (args, ctx) => {
      if (!ctx.owner) return NO_OWNER;
      const id = typeof args.contact_id === "string" ? args.contact_id.trim() : "";
      if (!CONTACT_ID_RE.test(id)) return { message: "Give the contact id from find_contact or list_contacts." };
      const contact = await getContact(ctx.db, ctx.owner, id);
      if (!contact) return { message: "No contact with that id was found in your list." };
      return { contact };
    },
  },
  {
    name: "update_contact",
    description:
      "Change details of one of your contacts. Pass the contact_id and only the fields to change. A field given as an empty string is cleared. " +
      "Tags, social accounts and purchases that are given replace the old ones. Use when the person asks to edit, fill in or correct a contact. " +
      "Agent Hub asks the person to confirm before the change is saved.",
    parameters: {
      type: "object",
      properties: {
        contact_id: { type: "string", description: "The contact id, from find_contact or list_contacts." },
        name: { type: "string", description: "Full name." },
        first_name: { type: "string", description: "First name." },
        email: { type: "string", description: "Email address." },
        phone: { type: "string", description: "Phone number." },
        whatsapp: { type: "string", description: "WhatsApp number or link." },
        telegram: { type: "string", description: "Telegram username, for example @name." },
        website: { type: "string", description: "Website address." },
        company: { type: "string", description: "Company." },
        job_title: { type: "string", description: "Job title." },
        street: { type: "string", description: "Street address." },
        city: { type: "string", description: "City." },
        region: { type: "string", description: "Region or state." },
        postal_code: { type: "string", description: "Postal code." },
        country: { type: "string", description: "Country." },
        source: { type: "string", description: "Where the lead came from, for example a trade fair." },
        summary: { type: "string", description: "Short details, up to 300 characters." },
        notes: { type: "string", description: "Notes." },
        category: { type: "string", description: "One group, for example customer or lead." },
        lead_score: { type: "number", description: "A whole number from 0 to 100." },
        tags: { type: "array", items: { type: "string" }, description: "The full list of tags." },
        social: {
          type: "object",
          description: "Social media accounts to set. Give only the ones to change; an empty string clears one.",
          properties: {
            linkedin: { type: "string" }, facebook: { type: "string" }, instagram: { type: "string" },
            x: { type: "string" }, tiktok: { type: "string" },
          },
        },
        purchases: {
          type: "array",
          description: "The full list of purchases. Replaces the old list.",
          items: {
            type: "object",
            properties: {
              date: { type: "string", description: "Date as YYYY-MM-DD, optional." },
              item: { type: "string", description: "What was bought." },
              amount: { type: "number", description: "Amount, optional." },
            },
            required: ["item"],
          },
        },
      },
      required: ["contact_id"],
    },
    write: true,
    run: async (args, ctx) => {
      if (!ctx.owner) return NO_OWNER;
      const id = typeof args.contact_id === "string" ? args.contact_id.trim() : "";
      if (!CONTACT_ID_RE.test(id)) return { message: "Give the contact id from find_contact or list_contacts." };
      const existing = await getContact(ctx.db, ctx.owner, id);
      if (!existing) return { message: "No contact with that id was found in your list." };

      const raw = recordToRaw(existing);
      for (const key of TEXT_FIELDS) if (args[key] !== undefined) raw[key] = scalarText(args[key]);
      if (args.lead_score !== undefined) raw.lead_score = args.lead_score === null ? "" : scalarText(args.lead_score);
      if (args.tags !== undefined) raw.tags = listText(args.tags);
      if (args.social !== undefined && typeof args.social === "object" && args.social !== null) {
        const social = args.social as Record<string, unknown>;
        for (const key of SOCIAL_KEYS) if (social[key] !== undefined) raw[`social_${key}`] = scalarText(social[key]);
      }
      if (args.purchases !== undefined) {
        if (!Array.isArray(args.purchases)) return { message: "Purchases must be a list of { date, item, amount } objects." };
        raw.purchases = args.purchases
          .map((p) => {
            const o = typeof p === "object" && p !== null ? (p as Record<string, unknown>) : {};
            return `${scalarText(o.date)} | ${scalarText(o.item)} | ${scalarText(o.amount)}`;
          })
          .join("\n");
      }

      const base = validateContact(raw);
      if (!base.ok) return { message: base.error };
      const details = parseDetails(raw);
      if (!details.ok) return { message: details.error };

      const saved = await updateContact(ctx.db, ctx.owner, id, { ...base.value, ...details.value });
      return saved ? { updated: true, contact_id: id } : { message: "The contact could not be saved. Try again." };
    },
  },
  {
    name: "count_contacts",
    description:
      "Count your contacts: all of them, or only those matching a search, category or tag. Use this when the person asks how many contacts they have, " +
      "so the number is the real total and not a count of the rows you listed.",
    parameters: {
      type: "object",
      properties: {
        q: { type: "string", description: "Text to search for in name, email, phone, company or city." },
        category: { type: "string", description: "Only contacts in this category." },
        tag: { type: "string", description: "Only contacts with this tag." },
      },
    },
    run: async (args, ctx) => {
      if (!ctx.owner) return NO_OWNER;
      const q = clean(args.q, 100);
      const category = clean(args.category, 50);
      const tag = clean(args.tag, 30);
      const total = await countContacts(ctx.db, ctx.owner, { q, category, tag });
      return { total, filtered: Boolean(q || category || tag) };
    },
  },
];
