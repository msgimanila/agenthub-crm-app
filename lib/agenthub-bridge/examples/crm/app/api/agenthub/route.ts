import { createAgentHubHandler } from "@yourorg/agenthub-bridge";
import { createClient } from "@supabase/supabase-js";
import { crmTools } from "../../../agenthub-tools";

// Server only. The service-role key never reaches the browser or Agent Hub.
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

const handler = createAgentHubHandler({
  app: "crm",
  key: process.env.AGENTHUB_KEY ?? "",
  db,
  tools: crmTools,
  allowWrites: true,
  log: (line) => console.log("[agenthub]", line),
});

export const dynamic = "force-dynamic";
export const GET = handler.GET;
export const POST = handler.POST;
