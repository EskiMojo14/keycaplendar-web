import { http, HttpResponse } from "msw";
import { network } from "virtual:msw";
import { expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { BannerHost } from "#/shared/components/banner";
import { SnackbarHost } from "#/shared/components/snackbar";
import type { Account } from "#/shared/lib/auth/account";
import { testAccount } from "#test/common/fixtures/account";

import * as copy from "./copy";
import { useProfileResetNotice } from "./use-profile-reset-notice";

const resetAt = "2026-12-18T16:00:00+00:00";
const { message } = copy.resetNotice;

interface NoticeProps {
  account: Account | null;
  onEdit: () => Promise<void>;
}

function Notice({ account, onEdit }: NoticeProps) {
  useProfileResetNotice({ account, onEdit });
  return (
    <>
      <BannerHost />
      <SnackbarHost />
    </>
  );
}

function mockAcknowledgement(status = 204) {
  const acknowledged = vi.fn<(url: URL, body: unknown) => void>();
  network.use(
    http.patch("*/rest/v1/user_metadata", async ({ request }) => {
      acknowledged(new URL(request.url), await request.json());
      return status === 204
        ? new HttpResponse(null, { status })
        : HttpResponse.json({ message: "Failed" }, { status });
    }),
  );
  return acknowledged;
}

test("stays until dismissed, then clears the reset", async () => {
  using acknowledged = mockAcknowledgement();
  const account = testAccount({ metadata: { profile_reset_at: resetAt } });
  const { rerender } = await page.renderWithProviders(
    <Notice account={account} onEdit={async () => {}} />,
  );

  await expect.element(page.getByText(message)).toBeVisible();
  await rerender(<Notice account={account} onEdit={async () => {}} />);
  await expect.element(page.getByText(message)).toBeVisible();
  expect(acknowledged).not.toHaveBeenCalled();

  await page.getByRole("button", { name: copy.resetNotice.dismiss }).click();
  await expect.element(page.getByText(message)).not.toBeInTheDocument();
  await vi.waitFor(() => expect(acknowledged).toHaveBeenCalledOnce());
  const [url, body] = acknowledged.mock.calls[0] ?? [];
  expect(body).toEqual({ profile_reset_at: null });
  expect(url?.searchParams.get("user_id")).toBe(`eq.${account.id}`);
  expect(url?.searchParams.get("profile_reset_at")).toBe(`eq.${resetAt}`);
});

test("editing the profile also clears the reset", async () => {
  using onEdit = vi.fn<() => Promise<void>>().mockResolvedValue();
  using acknowledged = mockAcknowledgement();
  const account = testAccount({ metadata: { profile_reset_at: resetAt } });
  await page.renderWithProviders(<Notice account={account} onEdit={onEdit} />);

  await page.getByRole("button", { name: copy.resetNotice.action }).click();
  expect(onEdit).toHaveBeenCalledOnce();
  await expect.element(page.getByText(message)).not.toBeInTheDocument();
  await vi.waitFor(() => expect(acknowledged).toHaveBeenCalledOnce());
});

test("keeps the notice when the profile dialog could not load", async () => {
  using onEdit = vi
    .fn<() => Promise<void>>()
    .mockRejectedValueOnce(new Error("The file was replaced"))
    .mockResolvedValue();
  using acknowledged = mockAcknowledgement();
  const account = testAccount({ metadata: { profile_reset_at: resetAt } });
  await page.renderWithProviders(<Notice account={account} onEdit={onEdit} />);

  const edit = page.getByRole("button", { name: copy.resetNotice.action });
  await edit.click();
  await vi.waitFor(() => expect(onEdit).toHaveBeenCalledOnce());
  await expect.element(page.getByText(message)).toBeVisible();
  expect(acknowledged).not.toHaveBeenCalled();

  await edit.click();
  await vi.waitFor(() => expect(acknowledged).toHaveBeenCalledOnce());
  await expect.element(page.getByText(message)).not.toBeInTheDocument();
});

test("reports a reset that could not be cleared", async () => {
  using acknowledged = mockAcknowledgement(500);
  using consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  const account = testAccount({ metadata: { profile_reset_at: resetAt } });
  await page.renderWithProviders(<Notice account={account} onEdit={async () => {}} />, {
    preferences: { sound: false },
  });

  await page.getByRole("button", { name: copy.resetNotice.dismiss }).click();
  await expect.element(page.getByText(copy.resetNotice.acknowledgeError)).toBeVisible();
  expect(acknowledged).toHaveBeenCalledOnce();
  expect(consoleError).toHaveBeenCalledOnce();
});

test("removes the notice when the reset clears another way or the user signs out", async () => {
  using acknowledged = mockAcknowledgement();
  const account = testAccount({ metadata: { profile_reset_at: resetAt } });
  const { rerender } = await page.renderWithProviders(
    <Notice account={account} onEdit={async () => {}} />,
  );
  await expect.element(page.getByText(message)).toBeVisible();

  // Saving the profile clears the reset.
  await rerender(<Notice account={testAccount()} onEdit={async () => {}} />);
  await expect.element(page.getByText(message)).not.toBeInTheDocument();

  await rerender(<Notice account={account} onEdit={async () => {}} />);
  await expect.element(page.getByText(message)).toBeVisible();
  await rerender(<Notice account={null} onEdit={async () => {}} />);
  await expect.element(page.getByText(message)).not.toBeInTheDocument();
  expect(acknowledged).not.toHaveBeenCalled();
});

test("does not notify users whose profile was not reset", async () => {
  using acknowledged = mockAcknowledgement();
  await page.renderWithProviders(<Notice account={testAccount()} onEdit={async () => {}} />);
  await expect.element(page.getByText(message)).not.toBeInTheDocument();
  expect(acknowledged).not.toHaveBeenCalled();
});
