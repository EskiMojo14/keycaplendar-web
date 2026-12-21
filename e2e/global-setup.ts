import { makeDbClient } from "./fixtures/database";
import { addLocalTestAdmin, removeLocalTestAdmin } from "./fixtures/local-test-admin";

/** Adds the local test admin for the run, and returns the teardown. */
export default async function globalSetup() {
  const added = await (async () => {
    await using client = await makeDbClient();
    // Await inside the scope, or the client closes while the query runs.
    return await addLocalTestAdmin(client);
  })();
  return async () => {
    if (!added) return;
    await using client = await makeDbClient();
    await removeLocalTestAdmin(client);
  };
}
