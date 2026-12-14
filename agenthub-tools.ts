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
  tagContacts,
  validateContact,
  type ContactFields,
} from "./lib/contacts.ts";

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

export const crmTools: ToolDef<Db>[] = [
  {
    name: "list_contacts",
    description:
      "List the newest of your contacts, with their ids. Use when the person asks to see their contacts, how many they have, or one category or group.",
    parameters: {
      type: "object",
      properties: {
        limit: { type: "number", description: "How many contacts to return, 1 to 50. Default 20." },
        category: { type: "string", description: "Only contacts in this category, for example customer." },
      },
    },
    run: async (args, ctx) => {
      if (!ctx.owner) return NO_OWNER;
      const limit = Math.min(Math.max(Math.floor(Number(args.limit ?? 20)) || 20, 1), 50);
      let query = ctx.db
        .from("contacts")
        .select("id,name,email,phone,category,created_at")
        .eq("owner_id", ctx.owner)
        .order("created_at", { ascending: false })
        .limit(limit);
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
      properties: { query: { type: "string", description: "Part of a name to look for." } },
      required: ["query"],
    },
    run: async (args, ctx) => {
      if (!ctx.owner) return NO_OWNER;
      const query = clean(args.query, 100);
      if (!query) return { message: "Tell me a name or part of a name to search for." };
      const { data, error } = await ctx.db
        .from("contacts")
        .select("id,name,email,phone,category,created_at")
        .eq("owner_id", ctx.owner)
        .ilike("name", `%${likeSafe(query)}%`)
        .limit(10);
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
];
