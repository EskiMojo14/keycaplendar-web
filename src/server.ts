import handler, { createServerEntry } from "@tanstack/react-start/server-entry";

import { sharedEnv } from "#/shared/lib/env";

// A new instance loads modules for about a second before its first request reaches the app.
// Opening the Supabase connection meanwhile overlaps its DNS, TCP and TLS setup with that work.
// The gateway rejects this credential-free request without querying the database.
void fetch(new URL("/rest/v1/", sharedEnv.VITE_SUPABASE_URL), { method: "HEAD" }).catch(
  () => undefined,
);

export default createServerEntry({
  fetch: (...args) => handler.fetch(...args),
});
