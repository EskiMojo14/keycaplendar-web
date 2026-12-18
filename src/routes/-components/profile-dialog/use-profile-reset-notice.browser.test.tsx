import { http, HttpResponse } from "msw";
import { network } from "virtual:msw";
import { expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { SnackbarHost } from "#/shared/components/snackbar";
import type { Account } from "#/shared/lib/auth/account";
import { testAccount } from "#test/common/fixtures/account";

import { useProfileResetNotice } from "./use-profile-reset-notice";

const resetAt = "2026-12-18T16:00:00+00:00";
const message = "An admin reset your display name and profile picture.";

interface NoticeProps {
  account: Account | null;
  onEdit: () => void;
}

function Notice({ account, onEdit }: NoticeProps) {
  useProfileResetNotice({ account, onEdit });
  return <SnackbarHost />;
}

test("tells the user once that an admin reset their profile", async () => {
  using onEdit = vi.fn<() => void>();
  using acknowledged = vi.fn<(url: URL, body: unknown) => void>();
  network.use(
    http.patch("*/rest/v1/user_metadata", async ({ request }) => {
      acknowledged(new URL(request.url), await request.json());
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const account = testAccount({ metadata: { profile_reset_at: resetAt } });
  const { rerender } = await page.renderWithProviders(<Notice account={account} onEdit={onEdit} />);

  await expect.element(page.getByText(message)).toBeVisible();
  await vi.waitFor(() => expect(acknowledged).toHaveBeenCalledOnce());
  const [url, body] = acknowledged.mock.calls[0] ?? [];
  expect(body).toEqual({ profile_reset_at: null });
  expect(url?.searchParams.get("user_id")).toBe(`eq.${account.id}`);
  expect(url?.searchParams.get("profile_reset_at")).toBe(`eq.${resetAt}`);

  // The acknowledged account no longer has a reset, and the notice stays until dismissed.
  await rerender(<Notice account={testAccount()} onEdit={onEdit} />);
  await expect.element(page.getByText(message)).toBeVisible();
  await page.getByRole("button", { name: "Edit profile" }).click();
  expect(onEdit).toHaveBeenCalledOnce();
  await expect.element(page.getByText(message)).not.toBeInTheDocument();
  expect(acknowledged).toHaveBeenCalledOnce();
});

test("removes the notice when the user signs out", async () => {
  network.use(http.patch("*/rest/v1/user_metadata", () => new HttpResponse(null, { status: 204 })));
  const account = testAccount({ metadata: { profile_reset_at: resetAt } });
  const { rerender } = await page.renderWithProviders(
    <Notice account={account} onEdit={() => {}} />,
  );
  await expect.element(page.getByText(message)).toBeVisible();

  await rerender(<Notice account={null} onEdit={() => {}} />);
  await expect.element(page.getByText(message)).not.toBeInTheDocument();
});

test("does not notify users whose profile was not reset", async () => {
  using acknowledged = vi.fn<() => Response>(() => new HttpResponse(null, { status: 204 }));
  network.use(http.patch("*/rest/v1/user_metadata", acknowledged));
  await page.renderWithProviders(<Notice account={testAccount()} onEdit={() => {}} />);
  await expect.element(page.getByText(message)).not.toBeInTheDocument();
  expect(acknowledged).not.toHaveBeenCalled();
});
