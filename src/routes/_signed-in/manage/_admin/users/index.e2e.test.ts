import * as crypto from "node:crypto";

import { http, HttpResponse, passthrough } from "msw";
import { toJSONAsync } from "seroval";

import { NavigationBar } from "#/shared/components/navigation-rail/index.e2e.model";
import { AppBar } from "#/shared/components/top-app-bar/index.e2e.model";
import {
  adminFixtures,
  authenticationFixtures,
  createTest,
  databaseFixtures,
  expect,
  makeDbClient,
  supabaseFixtures,
} from "#e2e/fixtures";
import { serverFns } from "#e2e/fixtures/server-fns.gen";

const test = createTest({ navigationBar: NavigationBar, appBar: AppBar });
const adminTest = test
  .extend(authenticationFixtures)
  .extend(databaseFixtures)
  .extend(adminFixtures)
  .extend(supabaseFixtures);

adminTest(
  "admins open Users from Manage and can return",
  async ({ page, navigationBar, appBar, testUser }) => {
    await page.goto("/");
    const manageLink = navigationBar.getLink("Manage");
    await expect(manageLink).toBeVisible();
    await manageLink.click();
    await expect(page).toHaveURL("/manage");
    await expect(appBar.title).toHaveText("Manage");
    await page.getByRole("link", { name: "Users", exact: true }).click();
    await expect(page).toHaveURL("/manage/users");
    await expect(manageLink).toHaveAttribute("aria-current", "page");
    await expect(appBar.title).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Sort users" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Users" }).getByText(testUser.email)).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://keycaplendar.eskimojo.dev/manage/users",
    );
    await page.reload();
    await expect(page.getByRole("list", { name: "Users" }).getByText(testUser.email)).toBeVisible();
    await page.getByRole("link", { name: "Back to Manage" }).click();
    await expect(page).toHaveURL("/manage");
  },
);

adminTest(
  "users can be searched, filtered, paged and assigned access",
  async ({ page, localDatabase, testStack }) => {
    const prefix = `list-${crypto.randomUUID()}`;
    const designer = `${prefix}-designer`;
    const emailPattern = `${prefix}-%@example.com`;
    testStack.defer(async () => {
      await localDatabase.sql`DELETE FROM auth.users WHERE email LIKE ${emailPattern}`;
      await localDatabase.sql`DELETE FROM public.designers WHERE username = ${designer}`;
    });
    const inserted = await localDatabase.sql<{
      id: string;
      email: string;
    }>`INSERT INTO auth.users (id, email, raw_user_meta_data)
     SELECT gen_random_uuid(), ${prefix} || '-' || lpad(n::text, 2, '0') || '@example.com',
       jsonb_build_object('name', 'List user ' || lpad(n::text, 2, '0'))
     FROM generate_series(1, 52) AS n
     RETURNING id, email`;
    await localDatabase.sql`INSERT INTO public.designers (username) VALUES (${designer})`;
    const target = inserted.rows.find((row) => row.email === `${prefix}-01@example.com`);
    if (!target) throw new Error("Missing test user.");

    await page.goto("/manage/users");
    await page.getByRole("searchbox", { name: "Search users" }).fill(prefix);
    await page.getByRole("button", { name: "Sort users" }).click();
    await page.getByRole("combobox", { name: "Sort by" }).click();
    await page.getByRole("option", { name: "Name", exact: true }).click();
    await page.getByRole("button", { name: "Sort users" }).click();
    await expect(page.getByText("List user 01", { exact: true })).toBeVisible();
    await expect(page.getByText("List user 51", { exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Load more" }).click();
    await expect(page.getByText("List user 52", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Editor access for List user 01" }).click();
    await page.getByRole("button", { name: "Grant editor access", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Editor access for List user 01" }),
    ).toBePressed();
    await page.getByRole("button", { name: "Editor", exact: true }).click();
    await expect(page.getByText("List user 01", { exact: true })).toBeVisible();
    await expect(page.getByText("List user 02", { exact: true })).toHaveCount(0);
    await page.getByText("List user 01", { exact: true }).click();
    await page.getByRole("combobox", { name: "Designer record" }).click();
    await page.getByRole("option", { name: designer, exact: true }).click();
    await expect
      .poll(async () => {
        const result = await localDatabase.sql<{
          designer_username: string;
        }>`SELECT designer_username FROM private.designer_users WHERE auth_user_id = ${target.id}`;
        return result.rows[0]?.designer_username;
      })
      .toBe(designer);
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Editor access for List user 01" }),
    ).toBePressed();
    await page.getByText("List user 01", { exact: true }).click();
    await expect(page.getByRole("combobox", { name: "Designer record" })).toHaveValue(designer);
    const adminToggle = page.getByRole("button", { name: "Admin access for List user 01" });
    await expect(adminToggle).not.toBePressed();
    await adminToggle.click();
    await page.getByRole("button", { name: "Grant admin access", exact: true }).click();
    await expect(adminToggle).toBePressed();
    const editorToggle = page.getByRole("button", { name: "Editor access for List user 01" });
    await expect(editorToggle).toBeVisible();
    await expect(editorToggle).toBeDisabled();
    await expect(editorToggle).toBePressed();
    await adminToggle.click();
    await page.getByRole("button", { name: "Remove admin access", exact: true }).click();
    await expect(adminToggle).not.toBePressed();
    await expect(editorToggle).toBeEnabled();
    await expect(editorToggle).toBePressed();
    await expect(page.getByRole("combobox", { name: "Designer record" })).toHaveValue(designer);
  },
);

adminTest(
  "search ignores surrounding whitespace without changing the input",
  async ({ page, testUser }) => {
    await page.goto("/manage/users");
    const search = page.getByRole("searchbox", { name: "Search users" });
    const user = page.getByRole("list", { name: "Users" }).getByText(testUser.email);
    await expect(user).toBeVisible();
    await search.fill(`missing-${testUser.email}`);
    await expect(page.getByRole("heading", { name: "No users found" })).toBeVisible();

    const paddedQuery = `\t${testUser.email}\u00a0`;
    await search.fill(paddedQuery);
    await expect(user).toBeVisible();
    await expect(search).toHaveValue(paddedQuery);
  },
);

adminTest(
  "loading all pages preserves users with tied and missing sign-in dates",
  async ({ page, localDatabase, testStack }) => {
    const prefix = `paged-${crypto.randomUUID()}`;
    const userIds = Array.from({ length: 102 }, () => crypto.randomUUID());
    const emailPattern = `${prefix}-%@example.invalid`;
    testStack.defer(async () => {
      await localDatabase.sql`
        DELETE FROM auth.users WHERE id = ANY(${userIds}::uuid[]) AND email LIKE ${emailPattern}
      `;
    });
    const inserted = await localDatabase.sql<{
      id: string;
      name: string;
      signed_in: boolean;
    }>`
      INSERT INTO auth.users (id, email, raw_user_meta_data, last_sign_in_at)
      SELECT id, ${prefix} || '-' || lpad(n::text, 3, '0') || '@example.invalid',
        jsonb_build_object('name', 'Pagination user ' || lpad(n::text, 3, '0')),
        CASE WHEN n <= 50 THEN '2026-01-03 00:00:00+00'::timestamptz END
      FROM unnest(${userIds}::uuid[]) WITH ORDINALITY AS users(id, n)
      RETURNING id, raw_user_meta_data->>'name' AS name, last_sign_in_at IS NOT NULL AS signed_in
    `;
    const expectedNames = inserted.rows
      .toSorted((left, right) => {
        if (left.signed_in !== right.signed_in) return left.signed_in ? -1 : 1;
        return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
      })
      .map(({ name }) => name);

    await page.goto("/manage/users");
    await page.getByRole("searchbox", { name: "Search users" }).fill(prefix);
    const users = page.getByRole("list", { name: "Users" });
    const names = users.getByText(/^Pagination user \d{3}$/);
    const loadMore = page.getByRole("button", { name: "Load more" });
    await expect(names).toHaveText(expectedNames.slice(0, 50));
    await loadMore.click();
    await expect(names).toHaveText(expectedNames.slice(0, 100));
    await loadMore.click();
    await expect(names).toHaveText(expectedNames);
    await expect(loadMore).toHaveCount(0);
  },
);

adminTest("admins cannot change their own admin access", async ({ page, testUser }) => {
  await page.goto("/manage/users");
  await page.getByRole("list", { name: "Users" }).getByText(testUser.email).click();
  const toggle = page.getByRole("button", { name: `Admin access for ${testUser.email}` });
  await expect(toggle).toBeVisible();
  await expect(toggle).toBeDisabled();
  await expect(toggle).toBePressed();
});

adminTest(
  "admin access changes do not deadlock with deletion of the same account",
  async ({ localDatabase, testStack, testUser }) => {
    const target = crypto.randomUUID();
    const email = `locks-${target}@example.com`;
    await localDatabase.sql`INSERT INTO auth.users (id, email) VALUES (${target}, ${email})`;
    testStack.defer(async () => {
      await localDatabase.sql`DELETE FROM auth.users WHERE id = ${target}`;
    });
    await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${target}, 'admin')`;

    await using deletion = await makeDbClient();
    await using change = await makeDbClient();
    await using cleanup = new AsyncDisposableStack();
    let changing: Promise<unknown> | undefined;
    // LIFO cleanup releases the deletion lock before waiting for the change.
    cleanup.defer(async () => {
      if (changing) await changing;
      await change.sql`ROLLBACK`;
    });
    cleanup.defer(async () => {
      await deletion.sql`ROLLBACK`;
    });
    await deletion.sql`BEGIN`;
    await deletion.sql`SET LOCAL statement_timeout = '5s'`;
    await deletion.sql`SELECT 1 FROM auth.users WHERE id = ${target} FOR UPDATE`;
    await deletion.sql`SELECT 1 FROM private.user_roles WHERE user_id = ${target} AND role = 'admin' FOR UPDATE`;
    await change.sql`BEGIN`;
    await change.sql`SET LOCAL statement_timeout = '5s'`;
    await change.sql`SELECT set_config('request.jwt.claim.sub', ${testUser.id}, true)`;
    const { rows } = await change.sql<{ pid: number }>`SELECT pg_backend_pid() AS pid`;
    const pid = rows[0]?.pid;
    if (!pid) throw new Error("Missing database backend ID.");
    changing = change.sql`SELECT public.admin_set_user_admin(${target}, false)`.then(
      () => null,
      (error: unknown) => error,
    );
    await expect
      .poll(async () => {
        const result = await localDatabase.sql<{
          waiting: boolean;
        }>`SELECT wait_event_type = 'Lock' AS waiting FROM pg_stat_activity WHERE pid = ${pid}`;
        return result.rows[0]?.waiting;
      })
      .toBe(true);

    await deletion.sql`DELETE FROM auth.users WHERE id = ${target}`;
    await deletion.sql`COMMIT`;
    expect(await changing).toBeNull();
    await change.sql`COMMIT`;
  },
);

adminTest(
  "granting admin access does not deadlock with deletion of the caller",
  async ({ localDatabase, testStack, testUser }) => {
    const target = crypto.randomUUID();
    const email = `grant-locks-${target}@example.com`;
    await localDatabase.sql`INSERT INTO auth.users (id, email) VALUES (${target}, ${email})`;
    testStack.defer(async () => {
      await localDatabase.sql`DELETE FROM auth.users WHERE id = ${target}`;
    });

    await using deletion = await makeDbClient();
    await using grant = await makeDbClient();
    await using cleanup = new AsyncDisposableStack();
    let granting: Promise<unknown> | undefined;
    let grantFinished = false;
    let grantError: unknown;
    // LIFO cleanup releases the deletion lock before waiting for the grant.
    cleanup.defer(async () => {
      if (granting) await granting;
      await grant.sql`ROLLBACK`;
    });
    cleanup.defer(async () => {
      await deletion.sql`ROLLBACK`;
    });
    await deletion.sql`BEGIN`;
    await deletion.sql`SET LOCAL statement_timeout = '5s'`;
    await deletion.sql`SELECT 1 FROM auth.users WHERE id = ${testUser.id} FOR UPDATE`;
    await grant.sql`BEGIN`;
    await grant.sql`SET LOCAL statement_timeout = '10s'`;
    await grant.sql`SELECT set_config('request.jwt.claim.sub', ${testUser.id}, true)`;
    const { rows } = await grant.sql<{ pid: number }>`SELECT pg_backend_pid() AS pid`;
    const pid = rows[0]?.pid;
    if (!pid) throw new Error("Missing database backend ID.");
    granting = grant.sql`SELECT public.admin_set_user_admin(${target}, true)`.then(
      () => {
        grantFinished = true;
        return null;
      },
      (error: unknown) => {
        grantFinished = true;
        grantError = error;
        return error;
      },
    );
    await expect
      .poll(async () => {
        if (grantFinished) {
          throw grantError ?? new Error("The grant completed without waiting.");
        }
        const result = await localDatabase.sql<{
          waiting: boolean;
        }>`SELECT wait_event_type = 'Lock' AS waiting FROM pg_stat_activity WHERE pid = ${pid}`;
        return result.rows[0]?.waiting;
      })
      .toBe(true);

    await deletion.sql`DELETE FROM auth.users WHERE id = ${testUser.id}`;
    await deletion.sql`COMMIT`;
    expect(await granting).toMatchObject({ code: "42501" });
    await grant.sql`ROLLBACK`;
    const result =
      await localDatabase.sql`SELECT 1 FROM private.user_roles WHERE user_id = ${target} AND role = 'admin'`;
    expect(result.rowCount).toBe(0);
  },
);

adminTest(
  "admin access changes do not deadlock with deletion of the existing assigner",
  async ({ localDatabase, testStack, testUser }) => {
    const assigner = crypto.randomUUID();
    const target = crypto.randomUUID();
    const assignerEmail = `assigner-${assigner}@example.com`;
    const targetEmail = `assigned-${target}@example.com`;
    testStack.defer(async () => {
      await localDatabase.sql`DELETE FROM auth.users WHERE id IN (${assigner}, ${target})`;
    });
    await localDatabase.sql`INSERT INTO auth.users (id, email) VALUES (${assigner}, ${assignerEmail}), (${target}, ${targetEmail})`;
    await localDatabase.sql`INSERT INTO private.user_roles (user_id, role, assigned_by) VALUES (${assigner}, 'admin', ${testUser.id}), (${target}, 'admin', ${assigner})`;

    await using deletion = await makeDbClient();
    await using change = await makeDbClient();
    await using cleanup = new AsyncDisposableStack();
    let changing: Promise<unknown> | undefined;
    cleanup.defer(async () => {
      if (changing) await changing;
      await change.sql`ROLLBACK`;
    });
    cleanup.defer(async () => {
      await deletion.sql`ROLLBACK`;
    });
    await deletion.sql`BEGIN`;
    await deletion.sql`SET LOCAL statement_timeout = '10s'`;
    await deletion.sql`SELECT 1 FROM auth.users WHERE id = ${assigner} FOR UPDATE`;
    await deletion.sql`SELECT pg_advisory_xact_lock(hashtext('private.user_roles.admin'))`;
    await change.sql`BEGIN`;
    await change.sql`SET LOCAL statement_timeout = '10s'`;
    await change.sql`SELECT set_config('request.jwt.claim.sub', ${testUser.id}, true)`;
    const { rows } = await change.sql<{ pid: number }>`SELECT pg_backend_pid() AS pid`;
    const pid = rows[0]?.pid;
    if (!pid) throw new Error("Missing database backend ID.");
    changing = change.sql`SELECT public.admin_set_user_admin(${target}, false)`.then(
      () => null,
      (error: unknown) => error,
    );
    await expect
      .poll(async () => {
        const result = await localDatabase.sql<{
          waiting: boolean;
        }>`SELECT wait_event_type = 'Lock' AS waiting FROM pg_stat_activity WHERE pid = ${pid}`;
        return result.rows[0]?.waiting;
      })
      .toBe(true);

    await deletion.sql`DELETE FROM auth.users WHERE id = ${assigner}`;
    await deletion.sql`COMMIT`;
    expect(await changing).toBeNull();
    await change.sql`COMMIT`;
    const roles =
      await localDatabase.sql`SELECT 1 FROM private.user_roles WHERE user_id = ${target} AND role = 'admin'`;
    expect(roles.rowCount).toBe(0);
  },
);

adminTest(
  "admin access changes retry when the existing assigner changes",
  async ({ localDatabase, testStack, testUser }) => {
    const oldAssigner = crypto.randomUUID();
    const newAssigner = crypto.randomUUID();
    const target = crypto.randomUUID();
    const oldEmail = `old-assigner-${oldAssigner}@example.com`;
    const newEmail = `new-assigner-${newAssigner}@example.com`;
    const targetEmail = `reassigned-${target}@example.com`;
    testStack.defer(async () => {
      await localDatabase.sql`DELETE FROM auth.users WHERE id IN (${oldAssigner}, ${newAssigner}, ${target})`;
    });
    await localDatabase.sql`INSERT INTO auth.users (id, email) VALUES (${oldAssigner}, ${oldEmail}), (${newAssigner}, ${newEmail}), (${target}, ${targetEmail})`;
    await localDatabase.sql`INSERT INTO private.user_roles (user_id, role, assigned_by) VALUES (${target}, 'admin', ${oldAssigner})`;

    await using blocker = await makeDbClient();
    await using deletion = await makeDbClient();
    await using change = await makeDbClient();
    await using cleanup = new AsyncDisposableStack();
    let changing: Promise<unknown> | undefined;
    cleanup.defer(async () => {
      if (changing) await changing;
      await change.sql`ROLLBACK`;
    });
    cleanup.defer(async () => {
      await deletion.sql`ROLLBACK`;
    });
    cleanup.defer(async () => {
      await blocker.sql`ROLLBACK`;
    });
    await blocker.sql`BEGIN`;
    await blocker.sql`SELECT 1 FROM auth.users WHERE id = ${oldAssigner} FOR UPDATE`;
    await change.sql`BEGIN`;
    await change.sql`SET LOCAL statement_timeout = '10s'`;
    await change.sql`SELECT set_config('request.jwt.claim.sub', ${testUser.id}, true)`;
    const changePidResult = await change.sql<{ pid: number }>`SELECT pg_backend_pid() AS pid`;
    const changePid = changePidResult.rows[0]?.pid;
    const blockerPidResult = await blocker.sql<{ pid: number }>`SELECT pg_backend_pid() AS pid`;
    const blockerPid = blockerPidResult.rows[0]?.pid;
    if (!changePid || !blockerPid) throw new Error("Missing database backend ID.");
    changing = change.sql`SELECT public.admin_set_user_admin(${target}, false)`.then(
      () => null,
      (error: unknown) => error,
    );
    await expect
      .poll(async () => {
        const result = await localDatabase.sql<{
          blocked: boolean;
        }>`SELECT ${blockerPid} = ANY(pg_blocking_pids(${changePid})) AS blocked`;
        return result.rows[0]?.blocked;
      })
      .toBe(true);

    await localDatabase.sql`UPDATE private.user_roles SET assigned_by = ${newAssigner} WHERE user_id = ${target} AND role = 'admin'`;
    await deletion.sql`BEGIN`;
    await deletion.sql`SET LOCAL statement_timeout = '10s'`;
    await deletion.sql`SELECT 1 FROM auth.users WHERE id = ${newAssigner} FOR UPDATE`;
    await deletion.sql`SELECT pg_advisory_xact_lock(hashtext('private.user_roles.admin'))`;
    const deletionPidResult = await deletion.sql<{ pid: number }>`SELECT pg_backend_pid() AS pid`;
    const deletionPid = deletionPidResult.rows[0]?.pid;
    if (!deletionPid) throw new Error("Missing database backend ID.");
    await blocker.sql`COMMIT`;
    await expect
      .poll(async () => {
        const result = await localDatabase.sql<{
          blocked: boolean;
        }>`SELECT ${deletionPid} = ANY(pg_blocking_pids(${changePid})) AS blocked`;
        return result.rows[0]?.blocked;
      })
      .toBe(true);
    await deletion.sql`DELETE FROM auth.users WHERE id = ${newAssigner}`;
    await deletion.sql`COMMIT`;
    expect(await changing).toBeNull();
    await change.sql`COMMIT`;
    const roles =
      await localDatabase.sql`SELECT 1 FROM private.user_roles WHERE user_id = ${target} AND role = 'admin'`;
    expect(roles.rowCount).toBe(0);
  },
);

adminTest(
  "confirmed role toggles play selection sounds only after successful changes",
  async ({ page, localDatabase, testStack, testUser, network }) => {
    const email = `sound-${crypto.randomUUID()}@example.com`;
    const inserted = await localDatabase.sql<{
      id: string;
    }>`INSERT INTO auth.users (id, email) VALUES (gen_random_uuid(), ${email}) RETURNING id`;
    const target = inserted.rows[0];
    if (!target) throw new Error("Missing test user.");
    testStack.defer(async () => {
      await localDatabase.sql`DELETE FROM auth.users WHERE id = ${target.id}`;
    });
    await localDatabase.sql`INSERT INTO public.user_settings (user_id, sound) VALUES (${testUser.id}, true) ON CONFLICT (user_id) DO UPDATE SET sound = true`;
    await page.addInitScript(() => {
      const buffers: Array<AudioBuffer | null> = [];
      Reflect.set(window, "__testSoundBuffers", buffers);
      // oxlint-disable-next-line typescript/unbound-method -- The original receiver is retained below.
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        buffers.push(this.buffer);
        return start.apply(this, args);
      };
    });
    const soundCount = () =>
      page.evaluate(() => {
        const buffers: Array<AudioBuffer | null> = Reflect.get(window, "__testSoundBuffers");
        return buffers.length;
      });

    await page.goto("/manage/users");
    await page.getByRole("searchbox", { name: "Search users" }).fill(email);
    const editor = page.getByRole("button", { name: `Editor access for ${email}` });
    await editor.click();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(editor).toBeFocused();
    await page.waitForTimeout(500);
    expect(await soundCount()).toBe(0);

    network.use(
      http.post("*/rest/v1/rpc/grant_editor", async () => {
        await new Promise((resolve) => setTimeout(resolve, 750));
        return passthrough();
      }),
    );
    await editor.click();
    await page.getByRole("button", { name: "Grant editor access", exact: true }).click();
    expect(await soundCount()).toBe(0);
    await expect(editor).toBePressed();
    await expect.poll(soundCount).toBe(1);

    await page.getByText(email, { exact: true }).click();
    const admin = page.getByRole("button", { name: `Admin access for ${email}` });
    await admin.click();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(admin).toBeFocused();
    expect(await soundCount()).toBe(1);

    let fail = true;
    network.use(
      http.post("*/rest/v1/rpc/admin_set_user_admin", () =>
        fail ? HttpResponse.json({ message: "Unavailable" }, { status: 500 }) : passthrough(),
      ),
    );
    await admin.click();
    await page.getByRole("button", { name: "Grant admin access", exact: true }).click();
    await expect(page.getByText("Could not update user access. Please try again.")).toBeVisible();
    await expect.poll(soundCount).toBe(2);
    expect(
      await page.evaluate(() => {
        const buffers: Array<AudioBuffer | null> = Reflect.get(window, "__testSoundBuffers");
        return buffers[0] !== buffers[1];
      }),
    ).toBe(true);

    // The failed confirmation stays mounted during its exit animation.
    const grantDialog = page
      .locator("dialog")
      .filter({ hasText: `Grant admin access to ${email}?` });
    await expect(grantDialog).toHaveCount(0);
    fail = false;
    await admin.click();
    await grantDialog.getByRole("button", { name: "Grant admin access", exact: true }).click();
    await expect(admin).toBePressed();
    await expect.poll(soundCount).toBe(3);
    expect(
      await page.evaluate(() => {
        const buffers: Array<AudioBuffer | null> = Reflect.get(window, "__testSoundBuffers");
        return buffers[0] === buffers[2];
      }),
    ).toBe(true);
    await admin.click();
    await page.getByRole("button", { name: "Remove admin access", exact: true }).click();
    await expect(admin).not.toBePressed();
    await expect.poll(soundCount).toBe(4);
    expect(
      await page.evaluate(() => {
        const buffers: Array<AudioBuffer | null> = Reflect.get(window, "__testSoundBuffers");
        return buffers[0] !== buffers[3] && buffers[1] !== buffers[3];
      }),
    ).toBe(true);
    await editor.click();
    await page.getByRole("button", { name: "Remove editor access", exact: true }).click();
    await expect(editor).not.toBePressed();
    await expect.poll(soundCount).toBe(5);
    expect(
      await page.evaluate(() => {
        const buffers: Array<AudioBuffer | null> = Reflect.get(window, "__testSoundBuffers");
        return buffers[3] === buffers[4];
      }),
    ).toBe(true);

    await localDatabase.sql`UPDATE public.user_settings SET sound = false WHERE user_id = ${testUser.id}`;
    await page.reload();
    await editor.click();
    await page.getByRole("button", { name: "Grant editor access", exact: true }).click();
    await expect(editor).toBePressed();
    await page.waitForTimeout(500);
    expect(await soundCount()).toBe(0);
  },
);

adminTest(
  "failed searches show an error and can be retried",
  async ({ page, network, testUser }) => {
    await page.goto("/manage/users");
    await expect(page.getByRole("list", { name: "Users" }).getByText(testUser.email)).toBeVisible();
    let unavailable = true;
    network.use(
      http.post("*/rest/v1/rpc/admin_users", () =>
        unavailable
          ? HttpResponse.json({ message: "Unavailable" }, { status: 503 })
          : passthrough(),
      ),
    );
    await page.getByRole("searchbox", { name: "Search users" }).fill("no-such-list-user");
    await expect(page.getByRole("heading", { name: "Could not load users" })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole("list", { name: "Users" })).toHaveCount(0);
    unavailable = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("heading", { name: "No users found" })).toBeVisible();
  },
);

adminTest(
  "failed background refreshes retain users and offer snackbar retries",
  async ({ page, network, localDatabase, testStack }) => {
    test.setTimeout(60_000);
    await page.clock.install();
    const email = `refresh-${crypto.randomUUID()}@example.com`;
    const userId = crypto.randomUUID();
    await localDatabase.sql`INSERT INTO auth.users (id, email) VALUES (${userId}, ${email})`;
    testStack.defer(async () => {
      await localDatabase.sql`DELETE FROM auth.users WHERE id = ${userId}`;
    });
    await page.goto("/manage/users");
    await page.getByRole("searchbox", { name: "Search users" }).fill(email);
    await expect(page).toHaveURL((url) => url.searchParams.get("query") === email);
    const row = page.getByRole("list", { name: "Users" }).getByText(email, { exact: true });
    await expect(row).toBeVisible();
    let failUsers = true;
    let failDesigners = false;
    let usersFailures = 0;
    let designersFailures = 0;
    network.use(
      http.post("*/rest/v1/rpc/admin_users", () => {
        if (!failUsers) return passthrough();
        usersFailures++;
        return HttpResponse.json({ message: "Unavailable" }, { status: 503 });
      }),
      http.post("*/rest/v1/rpc/admin_designer_options", () => {
        if (!failDesigners) return passthrough();
        designersFailures++;
        return HttpResponse.json({ message: "Unavailable" }, { status: 503 });
      }),
    );
    const editor = page.getByRole("button", { name: `Editor access for ${email}` });
    await editor.click();
    await page.getByRole("button", { name: "Grant editor access", exact: true }).click();
    const usersError = page.getByText("Could not refresh users. The list may be out of date.");
    // Let each network response schedule its next retry before advancing again.
    await expect(async () => {
      await page.clock.fastForward(1000);
      await expect(usersError).toBeVisible({ timeout: 200 });
    }).toPass({ intervals: [100], timeout: 15_000 });
    expect(usersFailures).toBeGreaterThan(1);
    await expect(row).toBeVisible();
    await expect(editor).not.toBePressed();
    failUsers = false;
    await page
      .getByRole("region", { name: "Notifications" })
      .getByRole("button", {
        name: "Try again",
      })
      .click();
    await expect(editor).toBePressed();

    failDesigners = true;
    await editor.click();
    await page.getByRole("button", { name: "Remove editor access", exact: true }).click();
    const designersError = page.getByText(
      "Could not refresh designer options. They may be out of date.",
    );
    await expect(async () => {
      await page.clock.fastForward(1000);
      await expect(designersError).toBeVisible({ timeout: 200 });
    }).toPass({ intervals: [100], timeout: 15_000 });
    expect(designersFailures).toBeGreaterThan(1);
    await expect(row).toBeVisible();
    await expect(editor).not.toBePressed();
    failDesigners = false;
    await page
      .getByRole("region", { name: "Notifications" })
      .getByRole("button", {
        name: "Try again",
      })
      .click();
    await expect(designersError).not.toBeVisible();
  },
);

adminTest.describe("independent search scenarios", () => {
  adminTest.describe.configure({ mode: "parallel" });

  adminTest("search remains editable while results load", async ({ page, network }) => {
    await page.goto("/manage/users");
    await expect(page.getByRole("list", { name: "Users" })).toBeVisible();
    let firstSearchStarted = false;
    network.use(
      http.post<Record<string, string>, { p_query: string }>(
        "*/rest/v1/rpc/admin_users",
        async ({ request }) => {
          const body = await request.json();
          if (body.p_query === "no-such-list-us") {
            firstSearchStarted = true;
            await new Promise((resolve) => setTimeout(resolve, 800));
          }
          return passthrough();
        },
      ),
    );
    const search = page.getByRole("searchbox", { name: "Search users" });
    await search.fill("no-such-list-us");
    await expect.poll(() => firstSearchStarted).toBe(true);
    await search.pressSequentially("er");
    await expect(search).toHaveValue("no-such-list-user");
    await expect(page).toHaveURL(/query=no-such-list-user/);
    await expect(page.getByRole("heading", { name: "No users found" })).toBeVisible();
    await expect(search).toHaveValue("no-such-list-user");
  });

  adminTest(
    "search waits for typing to settle before requesting users",
    async ({ page, network }) => {
      await page.clock.install();
      await page.goto("/manage/users");
      await expect(page.getByRole("list", { name: "Users" })).toBeVisible();
      // Pause page time so keystroke spacing cannot reach the debounce wait.
      await page.clock.pauseAt(Date.now() + 1000);
      const queries: Array<string> = [];
      network.use(
        http.post<Record<string, string>, { p_query: string }>(
          "*/rest/v1/rpc/admin_users",
          async ({ request }) => {
            const body = await request.json();
            queries.push(body.p_query);
            return passthrough();
          },
        ),
      );
      const search = page.getByRole("searchbox", { name: "Search users" });
      await search.pressSequentially("no-such-list-user", { delay: 30 });
      await expect(search).toHaveValue("no-such-list-user");
      await page.clock.runFor(299);
      expect(queries).toEqual([]);
      await page.clock.resume();
      await expect(page.getByRole("heading", { name: "No users found" })).toBeVisible();
      expect(queries).toEqual(["no-such-list-user"]);
    },
  );

  adminTest(
    "the local test admin is hidden from the user list",
    async ({ page, localDatabase }) => {
      const result =
        await localDatabase.sql`SELECT id FROM auth.users WHERE id = ${"b6288c4c-f49d-4c54-8666-290b8451a3e2"} AND email = ${"e2e-admin@example.invalid"}`;
      expect(result.rowCount).toBe(1);
      await page.goto("/manage/users");
      await page.getByRole("searchbox", { name: "Search users" }).fill("e2e-admin@example.invalid");
      await expect(page.getByRole("heading", { name: "No users found" })).toBeVisible();
    },
  );
});

adminTest(
  "an admin can confirm or cancel deleting a user",
  async ({ page, supabaseAdmin, localDatabase, testStack }) => {
    const email = `delete-${crypto.randomUUID()}@example.com`;
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: { name: "Alex Morgan" },
    });
    if (error) throw error;
    const userId = data.user.id;
    testStack.defer(async () => {
      const result = await localDatabase.sql`SELECT id FROM auth.users WHERE id = ${userId}`;
      if (result.rowCount) {
        const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(userId);
        if (deleteError) throw deleteError;
      }
    });

    await page.goto("/manage/users");
    await page.getByRole("searchbox", { name: "Search users" }).fill(email);
    await page.getByRole("list", { name: "Users" }).getByText(email, { exact: true }).click();
    const deleteButton = page.getByRole("button", { name: "Delete user Alex Morgan" });
    await deleteButton.click();
    const dialog = page.getByRole("alertdialog", { name: "Delete Alex Morgan?" });
    await expect(dialog.getByText(new RegExp(email))).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(
      page.getByRole("list", { name: "Users" }).getByText(email, { exact: true }),
    ).toBeVisible();

    await deleteButton.click();
    await dialog.getByRole("button", { name: "Delete user", exact: true }).click();
    await expect(page.getByRole("heading", { name: "No users found" })).toBeVisible();
    const result = await localDatabase.sql`SELECT id FROM auth.users WHERE id = ${userId}`;
    expect(result.rowCount).toBe(0);
  },
);

adminTest(
  "an Auth deletion failure does not report success or remove the user",
  async ({ page, localDatabase, testStack }) => {
    const userId = crypto.randomUUID();
    const email = `seeded-${crypto.randomUUID()}@example.invalid`;
    testStack.defer(async () => {
      await localDatabase.sql`DELETE FROM auth.users WHERE id = ${userId}`;
    });
    await localDatabase.sql`INSERT INTO auth.users (id, email, banned_until) VALUES (${userId}, ${email}, '9999-12-31 23:59:59+00')`;
    await localDatabase.sql`INSERT INTO private.user_roles (user_id, role) VALUES (${userId}, 'admin')`;
    await page.goto("/manage/users");
    await page.getByRole("searchbox", { name: "Search users" }).fill(email);
    await page.getByRole("list", { name: "Users" }).getByText(email, { exact: true }).click();
    await page.getByRole("button", { name: `Delete user ${email}` }).click();
    await page
      .getByRole("alertdialog", { name: `Delete ${email}?` })
      .getByRole("button", { name: "Delete user", exact: true })
      .click();
    await expect(page.getByText("Could not delete the user. Please try again.")).toBeVisible();
    const result = await localDatabase.sql`SELECT id FROM auth.users WHERE id = ${userId}`;
    expect(result.rowCount).toBe(1);
    await page.reload();
    await expect(page.getByRole("list", { name: "Users" }).getByText(email)).toBeVisible();
  },
);

adminTest(
  "a revoked admin cannot delete a user",
  async ({ page, adminRole, supabaseAdmin, localDatabase, testStack }) => {
    const email = `delete-${crypto.randomUUID()}@example.com`;
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: { name: "Alex Morgan" },
    });
    if (error) throw error;
    const userId = data.user.id;
    testStack.defer(async () => {
      const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(userId);
      if (deleteError) throw deleteError;
    });
    await page.goto("/manage/users");
    await page.getByRole("searchbox", { name: "Search users" }).fill(email);
    await expect(page).toHaveURL((url) => url.searchParams.get("query") === email);
    await expect(page.getByRole("list", { name: "Users" }).getByText(email)).toBeVisible();
    await page.getByRole("list", { name: "Users" }).getByText(email, { exact: true }).click();
    await page.getByRole("button", { name: "Delete user Alex Morgan" }).click();
    const dialog = page.getByRole("alertdialog", { name: "Delete Alex Morgan?" });
    await expect(dialog).toBeVisible();
    await adminRole.revoke();
    const deletionResponse = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        new URL(response.url()).pathname ===
          serverFns["src/shared/lib/auth/index.ts"].deleteUserFn.url.slice(1),
    );
    await dialog.getByRole("button", { name: "Delete user", exact: true }).click();
    expect((await deletionResponse).status()).toBe(403);
    await expect(page.getByText("Could not delete the user. Please try again.")).toBeVisible();
    const result = await localDatabase.sql`SELECT id FROM auth.users WHERE id = ${userId}`;
    expect(result.rowCount).toBe(1);
  },
);

adminTest(
  "an anonymous caller cannot delete a user",
  async ({ playwright, baseURL, supabaseAdmin, localDatabase, testStack }) => {
    if (!baseURL) throw new Error("An E2E base URL is required.");
    const email = `delete-${crypto.randomUUID()}@example.com`;
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      email_confirm: true,
    });
    if (error) throw error;
    const userId = data.user.id;
    testStack.defer(async () => {
      const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(userId);
      if (deleteError) throw deleteError;
    });
    const request = await playwright.request.newContext({ baseURL });
    testStack.defer(() => request.dispose());
    const response = await request.post(
      serverFns["src/shared/lib/auth/index.ts"].deleteUserFn.url.slice(1),
      {
        data: await toJSONAsync({ data: { userId } }),
        headers: {
          "content-type": "application/json",
          "x-tsr-serverfn": "true",
          origin: new URL(baseURL).origin,
        },
      },
    );
    expect(response.status(), await response.text()).toBe(401);
    const result = await localDatabase.sql`SELECT id FROM auth.users WHERE id = ${userId}`;
    expect(result.rowCount).toBe(1);
  },
);

adminTest(
  "an admin can delete their own account and is signed out",
  async ({ page, testUser, localDatabase }) => {
    await page.goto("/manage/users");
    await page.getByRole("searchbox", { name: "Search users" }).fill(testUser.email);
    await page
      .getByRole("list", { name: "Users" })
      .getByText(testUser.email, { exact: true })
      .click();
    await page.getByRole("button", { name: `Delete user ${testUser.email}` }).click();
    const dialog = page.getByRole("alertdialog", { name: `Delete ${testUser.email}?` });
    await dialog.getByRole("button", { name: "Delete user", exact: true }).click();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("link", { name: "Manage" })).toBeHidden();
    const result = await localDatabase.sql`SELECT id FROM auth.users WHERE id = ${testUser.id}`;
    expect(result.rowCount).toBe(0);
  },
);

adminTest("role filters survive refresh and are removed when cleared", async ({ page }) => {
  await page.goto("/manage/users");
  const designerFilter = page.getByRole("button", { name: "Designer", exact: true });

  await designerFilter.click();
  await expect(page).toHaveURL(/filter=/);
  await expect(designerFilter).toBePressed();

  await page.reload();
  await expect(designerFilter).toBePressed();

  await designerFilter.click();
  await expect(page).not.toHaveURL(/filter=/);
  await expect(designerFilter).not.toBePressed();
});

adminTest("sort choices persist and preserve the search and role filters", async ({ page }) => {
  await page.goto("/manage/users");
  await page.getByRole("searchbox", { name: "Search users" }).fill("Alex");
  await page.getByRole("button", { name: "Designer", exact: true }).click();
  // Let the debounced search navigate first; its view transition can swallow the sort click.
  await expect(page).toHaveURL(
    (url) => url.searchParams.get("query") === "Alex" && url.searchParams.has("filter"),
  );
  await page.getByRole("button", { name: "Sort users" }).click();
  const sortBy = page.getByRole("combobox", { name: "Sort by" });
  await expect(sortBy).toHaveValue("Last sign-in");
  await expect(page.getByRole("button", { name: "Newest" })).toBePressed();
  await sortBy.click();
  await page.getByRole("option", { name: "Name", exact: true }).click();
  await expect(page.getByRole("button", { name: "A-Z" })).toBePressed();
  await page.getByRole("button", { name: "Z-A" }).click();
  await expect(page).toHaveURL(/sortBy=name/);
  await expect(page.getByRole("button", { name: "Z-A" })).toBePressed();
  await page.reload();
  await expect(page.getByRole("searchbox", { name: "Search users" })).toHaveValue("Alex");
  await expect(page.getByRole("button", { name: "Designer", exact: true })).toBePressed();
  await page.getByRole("button", { name: "Sort users" }).click();
  await expect(sortBy).toHaveValue("Name");
  await expect(page.getByRole("button", { name: "Z-A" })).toBePressed();
  await sortBy.click();
  await page.getByRole("option", { name: "Created at" }).click();
  await expect(page.getByRole("button", { name: "Newest" })).toBePressed();
});
