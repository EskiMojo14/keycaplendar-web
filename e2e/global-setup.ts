import { makeDbClient } from "./fixtures/database";
import { addLocalTestAdmin } from "./fixtures/local-test-admin";

/**
 * Adds the local test admin. It stays after the run: concurrent runs share the
 * database, and one finishing must not remove it while another needs it.
 */
export default async function globalSetup() {
  await using client = await makeDbClient();
  await addLocalTestAdmin(client);
}
