import { randomUUID } from "node:crypto";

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
  "Admin opens the Users page by default",
  async ({ page, navigationBar, appBar, testUser }) => {
    await page.goto("/");
    const adminLink = navigationBar.getLink("Admin");
    await expect(adminLink).toBeVisible();
    await adminLink.click();
    await expect(page).toHaveURL("/admin/users");
    await expect(adminLink).toHaveAttribute("aria-current", "page");
    await expect(appBar.title).toHaveCount(0);
    const adminTabs = page.getByRole("navigation", { name: "Admin sections" });
    const usersTab = adminTabs.getByRole("link", { name: "Users" });
    await expect(usersTab).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("button", { name: "Sort users" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Users" }).getByText(testUser.email)).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    await page.reload();
    await expect(page.getByRole("list", { name: "Users" }).getByText(testUser.email)).toBeVisible();
  },
);

adminTest(
  "users can be searched, filtered, paged and assigned access",
  async ({ page, localDatabase, testStack }) => {
    const prefix = `list-${randomUUID()}`;
    const designer = `${prefix}-designer`;
    testStack.defer(async () => {
      await localDatabase.query("DELETE FROM auth.users WHERE email LIKE $1", [
        `${prefix}-%@example.com`,
      ]);
      await localDatabase.query("DELETE FROM public.designers WHERE username = $1", [designer]);
    });
    const inserted = await localDatabase.query<{ id: string; email: string }>(
      `INSERT INTO auth.users (id, email, raw_user_meta_data)
     SELECT gen_random_uuid(), $1 || '-' || lpad(n::text, 2, '0') || '@example.com',
       jsonb_build_object('name', 'List user ' || lpad(n::text, 2, '0'))
     FROM generate_series(1, 52) AS n
     RETURNING id, email`,
      [prefix],
    );
    await localDatabase.query("INSERT INTO public.designers (username) VALUES ($1)", [designer]);
    const target = inserted.rows.find((row) => row.email === `${prefix}-01@example.com`);
    if (!target) throw new Error("Missing test user.");

    await page.goto("/admin/users");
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
    ).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Editor", exact: true }).click();
    await expect(page.getByText("List user 01", { exact: true })).toBeVisible();
    await expect(page.getByText("List user 02", { exact: true })).toHaveCount(0);
    await page.getByText("List user 01", { exact: true }).click();
    await page.getByRole("combobox", { name: "Designer record" }).click();
    await page.getByRole("option", { name: designer, exact: true }).click();
    await expect
      .poll(async () => {
        const result = await localDatabase.query<{ designer_username: string }>(
          "SELECT designer_username FROM private.designer_users WHERE auth_user_id = $1",
          [target.id],
        );
        return result.rows[0]?.designer_username;
      })
      .toBe(designer);
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Editor access for List user 01" }),
    ).toHaveAttribute("aria-pressed", "true");
    await page.getByText("List user 01", { exact: true }).click();
    await expect(page.getByRole("combobox", { name: "Designer record" })).toHaveValue(designer);
    const adminToggle = page.getByRole("button", { name: "Admin access for List user 01" });
    await expect(adminToggle).toHaveAttribute("aria-pressed", "false");
    await adminToggle.click();
    await page.getByRole("button", { name: "Grant admin access", exact: true }).click();
    await expect(adminToggle).toHaveAttribute("aria-pressed", "true");
    const editorToggle = page.getByRole("button", { name: "Editor access for List user 01" });
    await expect(editorToggle).toBeVisible();
    await expect(editorToggle).toBeDisabled();
    await expect(editorToggle).toHaveAttribute("aria-pressed", "true");
    await adminToggle.click();
    await page.getByRole("button", { name: "Remove admin access", exact: true }).click();
    await expect(adminToggle).toHaveAttribute("aria-pressed", "false");
    await expect(editorToggle).toBeEnabled();
    await expect(editorToggle).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("combobox", { name: "Designer record" })).toHaveValue(designer);
  },
);

adminTest("admins cannot change their own admin access", async ({ page, testUser }) => {
  await page.goto("/admin/users");
  await page.getByRole("list", { name: "Users" }).getByText(testUser.email).click();
  const toggle = page.getByRole("button", { name: `Admin access for ${testUser.email}` });
  await expect(toggle).toBeVisible();
  await expect(toggle).toBeDisabled();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
});

adminTest(
  "confirmed role toggles play selection sounds only after successful changes",
  async ({ page, localDatabase, testStack, testUser, network }) => {
    const email = `sound-${randomUUID()}@example.com`;
    const inserted = await localDatabase.query<{ id: string }>(
      "INSERT INTO auth.users (id, email) VALUES (gen_random_uuid(), $1) RETURNING id",
      [email],
    );
    const target = inserted.rows[0];
    if (!target) throw new Error("Missing test user.");
    testStack.defer(async () => {
      await localDatabase.query("DELETE FROM auth.users WHERE id = $1", [target.id]);
    });
    await localDatabase.query(
      "INSERT INTO public.user_settings (user_id, sound) VALUES ($1, true) ON CONFLICT (user_id) DO UPDATE SET sound = true",
      [testUser.id],
    );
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

    await page.goto("/admin/users");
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
    await expect(editor).toHaveAttribute("aria-pressed", "true");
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

    fail = false;
    await admin.click();
    await page.getByRole("button", { name: "Grant admin access", exact: true }).click();
    await expect(admin).toHaveAttribute("aria-pressed", "true");
    await expect.poll(soundCount).toBe(3);
    expect(
      await page.evaluate(() => {
        const buffers: Array<AudioBuffer | null> = Reflect.get(window, "__testSoundBuffers");
        return buffers[0] === buffers[2];
      }),
    ).toBe(true);
    await admin.click();
    await page.getByRole("button", { name: "Remove admin access", exact: true }).click();
    await expect(admin).toHaveAttribute("aria-pressed", "false");
    await expect.poll(soundCount).toBe(4);
    expect(
      await page.evaluate(() => {
        const buffers: Array<AudioBuffer | null> = Reflect.get(window, "__testSoundBuffers");
        return buffers[0] !== buffers[3] && buffers[1] !== buffers[3];
      }),
    ).toBe(true);
    await editor.click();
    await page.getByRole("button", { name: "Remove editor access", exact: true }).click();
    await expect(editor).toHaveAttribute("aria-pressed", "false");
    await expect.poll(soundCount).toBe(5);
    expect(
      await page.evaluate(() => {
        const buffers: Array<AudioBuffer | null> = Reflect.get(window, "__testSoundBuffers");
        return buffers[3] === buffers[4];
      }),
    ).toBe(true);

    await localDatabase.query("UPDATE public.user_settings SET sound = false WHERE user_id = $1", [
      testUser.id,
    ]);
    await page.reload();
    await editor.click();
    await page.getByRole("button", { name: "Grant editor access", exact: true }).click();
    await expect(editor).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(500);
    expect(await soundCount()).toBe(0);
  },
);

adminTest(
  "failed searches show an error and can be retried",
  async ({ page, network, testUser }) => {
    await page.goto("/admin/users");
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

adminTest("search remains editable while results load", async ({ page, network }) => {
  await page.goto("/admin/users");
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
    await page.goto("/admin/users");
    await expect(page.getByRole("list", { name: "Users" })).toBeVisible();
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
    await expect(page.getByRole("heading", { name: "No users found" })).toBeVisible();
    expect(queries).toEqual(["no-such-list-user"]);
  },
);

adminTest("the local test admin is hidden from the user list", async ({ page, localDatabase }) => {
  const result = await localDatabase.query(
    "SELECT id FROM auth.users WHERE id = $1 AND email = $2",
    ["b6288c4c-f49d-4c54-8666-290b8451a3e2", "e2e-admin@example.invalid"],
  );
  expect(result.rowCount).toBe(1);
  await page.goto("/admin/users");
  await page.getByRole("searchbox", { name: "Search users" }).fill("e2e-admin@example.invalid");
  await expect(page.getByRole("heading", { name: "No users found" })).toBeVisible();
});

adminTest(
  "an admin can confirm or cancel deleting a user",
  async ({ page, supabaseAdmin, localDatabase, testStack }) => {
    const email = `delete-${randomUUID()}@example.com`;
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      email_confirm: true,
      user_metadata: { name: "Alex Morgan" },
    });
    if (error) throw error;
    const userId = data.user.id;
    testStack.defer(async () => {
      const result = await localDatabase.query("SELECT id FROM auth.users WHERE id = $1", [userId]);
      if (result.rowCount) {
        const { error: deleteError } = await supabaseAdmin.auth.admin.deleteUser(userId);
        if (deleteError) throw deleteError;
      }
    });

    await page.goto("/admin/users");
    await page.getByRole("searchbox", { name: "Search users" }).fill(email);
    await page.getByText("Alex Morgan", { exact: true }).click();
    const deleteButton = page.getByRole("button", { name: "Delete user Alex Morgan" });
    await deleteButton.click();
    const dialog = page.getByRole("alertdialog", { name: "Delete Alex Morgan?" });
    await expect(dialog.getByText(new RegExp(email))).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByText("Alex Morgan", { exact: true })).toBeVisible();

    await deleteButton.click();
    await dialog.getByRole("button", { name: "Delete user", exact: true }).click();
    await expect(page.getByRole("heading", { name: "No users found" })).toBeVisible();
    const result = await localDatabase.query("SELECT id FROM auth.users WHERE id = $1", [userId]);
    expect(result.rowCount).toBe(0);
  },
);

adminTest(
  "an Auth deletion failure does not report success or remove the user",
  async ({ page, localDatabase, testStack }) => {
    const userId = randomUUID();
    const email = `seeded-${randomUUID()}@example.invalid`;
    testStack.defer(async () => {
      await localDatabase.query("DELETE FROM auth.users WHERE id = $1", [userId]);
    });
    await localDatabase.query(
      "INSERT INTO auth.users (id, email, banned_until) VALUES ($1, $2, '9999-12-31 23:59:59+00')",
      [userId, email],
    );
    await localDatabase.query(
      "INSERT INTO private.user_roles (user_id, role) VALUES ($1, 'admin')",
      [userId],
    );
    await page.goto("/admin/users");
    await page.getByRole("searchbox", { name: "Search users" }).fill(email);
    await page.getByRole("list", { name: "Users" }).getByText(email, { exact: true }).click();
    await page.getByRole("button", { name: `Delete user ${email}` }).click();
    await page
      .getByRole("alertdialog", { name: `Delete ${email}?` })
      .getByRole("button", { name: "Delete user", exact: true })
      .click();
    await expect(page.getByText("Could not delete the user. Please try again.")).toBeVisible();
    const result = await localDatabase.query("SELECT id FROM auth.users WHERE id = $1", [userId]);
    expect(result.rowCount).toBe(1);
    await page.reload();
    await expect(page.getByRole("list", { name: "Users" }).getByText(email)).toBeVisible();
  },
);

adminTest(
  "a revoked admin cannot delete a user",
  async ({ page, adminRole, supabaseAdmin, localDatabase, testStack }) => {
    const email = `delete-${randomUUID()}@example.com`;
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
    await page.goto("/admin/users");
    await page.getByRole("searchbox", { name: "Search users" }).fill(email);
    await expect(page).toHaveURL((url) => url.searchParams.get("query") === email);
    await expect(page.getByRole("list", { name: "Users" }).getByText(email)).toBeVisible();
    await page.getByText("Alex Morgan", { exact: true }).click();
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
    const result = await localDatabase.query("SELECT id FROM auth.users WHERE id = $1", [userId]);
    expect(result.rowCount).toBe(1);
  },
);

adminTest(
  "an anonymous caller cannot delete a user",
  async ({ playwright, baseURL, supabaseAdmin, localDatabase, testStack }) => {
    if (!baseURL) throw new Error("An E2E base URL is required.");
    const email = `delete-${randomUUID()}@example.com`;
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
    const result = await localDatabase.query("SELECT id FROM auth.users WHERE id = $1", [userId]);
    expect(result.rowCount).toBe(1);
  },
);

adminTest(
  "an admin can delete their own account and is signed out",
  async ({ page, testUser, localDatabase }) => {
    await page.goto("/admin/users");
    await page.getByRole("searchbox", { name: "Search users" }).fill(testUser.email);
    await page
      .getByRole("list", { name: "Users" })
      .getByText(testUser.email, { exact: true })
      .click();
    await page.getByRole("button", { name: `Delete user ${testUser.email}` }).click();
    const dialog = page.getByRole("alertdialog", { name: `Delete ${testUser.email}?` });
    await dialog.getByRole("button", { name: "Delete user", exact: true }).click();
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("link", { name: "Admin" })).toBeHidden();
    const result = await localDatabase.query("SELECT id FROM auth.users WHERE id = $1", [
      testUser.id,
    ]);
    expect(result.rowCount).toBe(0);
  },
);

adminTest("role filters survive refresh and are removed when cleared", async ({ page }) => {
  await page.goto("/admin/users");
  const designerFilter = page.getByRole("button", { name: "Designer", exact: true });

  await designerFilter.click();
  await expect(page).toHaveURL(/filter=/);
  await expect(designerFilter).toHaveAttribute("aria-pressed", "true");

  await page.reload();
  await expect(designerFilter).toHaveAttribute("aria-pressed", "true");

  await designerFilter.click();
  await expect(page).not.toHaveURL(/filter=/);
  await expect(designerFilter).toHaveAttribute("aria-pressed", "false");
});

adminTest("sort choices persist and preserve the search and role filters", async ({ page }) => {
  await page.goto("/admin/users");
  await page.getByRole("searchbox", { name: "Search users" }).fill("Alex");
  await page.getByRole("button", { name: "Designer", exact: true }).click();
  await page.getByRole("button", { name: "Sort users" }).click();
  const sortBy = page.getByRole("combobox", { name: "Sort by" });
  await expect(sortBy).toHaveValue("Last sign-in");
  await expect(page.getByRole("button", { name: "Newest" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await sortBy.click();
  await page.getByRole("option", { name: "Name", exact: true }).click();
  await expect(page.getByRole("button", { name: "A-Z" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Z-A" }).click();
  await expect(page).toHaveURL(/sortBy=name/);
  await expect(page.getByRole("button", { name: "Z-A" })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByRole("searchbox", { name: "Search users" })).toHaveValue("Alex");
  await expect(page.getByRole("button", { name: "Designer", exact: true })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Sort users" }).click();
  await expect(sortBy).toHaveValue("Name");
  await expect(page.getByRole("button", { name: "Z-A" })).toHaveAttribute("aria-pressed", "true");
  await sortBy.click();
  await page.getByRole("option", { name: "Created at" }).click();
  await expect(page.getByRole("button", { name: "Newest" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
