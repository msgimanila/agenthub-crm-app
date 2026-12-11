import type { ToolDef } from "@/lib/agenthub-bridge/src/index";

// The CRM's tools for Agent Hub. Each person sees only their own contacts: every read filters on
// ctx.owner, and every add stores it. Without an owner (a shared key), the tools refuse and touch nothing.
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
    description: "List the newest of your contacts. Use when the person asks to see their contacts, or how many they have.",
    parameters: {
      type: "object",
      properties: { limit: { type: "number", description: "How many contacts to return, 1 to 50. Default 20." } },
    },
    run: async (args, ctx) => {
      if (!ctx.owner) return NO_OWNER;
      const limit = Math.min(Math.max(Math.floor(Number(args.limit ?? 20)) || 20, 1), 50);
      const { data, error } = await ctx.db
        .from("contacts")
        .select("id,name,email,phone,created_at")
        .eq("owner_id", ctx.owner)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data;
    },
  },
  {
    name: "find_contact",
    description: "Find your contacts whose name contains the text given. Use when the person asks about a particular person or company.",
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
        .select("id,name,email,phone,created_at")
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
];
