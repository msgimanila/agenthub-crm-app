 
import { createAgentHubHandler } from "@/lib/agenthub-bridge/src/index";
import { getDb } from "@/lib/db";
import { ownerForKey } from "@/lib/keys";
import { crmTools, type Db } from "@/agenthub-tools";

// Agent Hub connects here (MCP over HTTPS). Each person has their own key (see scripts/keys.ts), and the
// key decides whose contacts the tools see. Built on the first request, so the build never needs the keys.
type Handler = ReturnType<typeof createAgentHubHandler<Db>>;
let handler: Handler | null = null;

function get(): Handler {
  handler ??= createAgentHubHandler<Db>({
    app: "crm",
    authenticate: (key) => ownerForKey(getDb(), key),
    db: getDb(),
    tools: crmTools,
    allowWrites: true,
    log: (line) => console.log("[agenthub]", line),
  });
  return handler;
}

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  return get().GET(req);
}

export async function POST(req: Request) {
  return get().POST(req);
}
