import { currentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { contactsToCsv, exportContacts } from "@/lib/contacts";

export const dynamic = "force-dynamic";

/** Downloads the signed-in person's contacts as a CSV that the import accepts. */
export async function GET() {
  const user = await currentUser();
  if (!user) return new Response("Sign in to export your contacts.", { status: 401 });

  const rows = await exportContacts(getDb(), user.id);
  return new Response(contactsToCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="contacts.csv"',
    },
  });
}
