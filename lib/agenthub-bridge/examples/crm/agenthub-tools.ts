import type { ToolDef } from "@yourorg/agenthub-bridge";

// The CRM's own tools. Each tool reads or writes its own Supabase tables through ctx.db.
// Keep descriptions in plain words: the agent chooses a tool from them.
type Db = { from: (table: string) => any };

export const crmTools: ToolDef<Db>[] = [
  {
    name: "list_contacts",
    description: "List the newest contacts. Use when the person asks to see, find or count their contacts.",
    parameters: { type: "object", properties: { limit: { type: "number", description: "How many, 1 to 50. Default 20." } } },
    run: async (args, ctx) => {
      const limit = Math.min(Math.max(Number(args.limit ?? 20), 1), 50);
      const { data, error } = await ctx.db.from("contacts").select("id,name,email,created_at").order("created_at", { ascending: false }).limit(limit);
      if (error) throw error;
      return data;
    },
  },
  {
    name: "add_contact",
    description: "Add a new contact with a name and optional email. Use when the person asks to add or save someone as a contact.",
    parameters: {
      type: "object",
      properties: { name: { type: "string" }, email: { type: "string" } },
      required: ["name"],
    },
    write: true,
    run: async (args, ctx) => {
      const { data, error } = await ctx.db.from("contacts").insert({ name: String(args.name).slice(0, 200), email: args.email ? String(args.email).slice(0, 200) : null }).select("id,name").single();
      if (error) throw error;
      return { saved: data };
    },
  },
];
