import { createClient } from "@supabase/supabase-js";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { network } from "virtual:msw";
import { expect, onTestFinished, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import {
  DetailActions,
  SavedSetButtons,
} from "#/routes/(keysets)/keysets/-components/detail-actions";
import { PreferencesAction } from "#/shared/components/prefs/dialog";
import { SnackbarHost } from "#/shared/components/snackbar";
import { savedSetMembershipKey } from "#/shared/lib/user-keyset-queries";
import type { UserKeysetCategory } from "#/shared/lib/user-keysets";
import { katLich } from "#test/common/fixtures/keysets";
import type { Database } from "#types/supabase";

import { KeysetDetail } from ".";

import "./index.css";

const shareUrl = `https://keycaplendar.eskimojo.dev/keysets/${katLich.id}/KAT%20Lich`;

test("shows the interest-check date alongside or instead of the group-buy period", async () => {
  const { rerender } = await page.renderWithProviders(
    <KeysetDetail keyset={{ ...katLich, thumbnail: "" }} />,
  );
  await expect.element(page.getByText("7 Jan until 31 Jan 2020")).toBeVisible();
  await expect.element(page.getByText("IC posted 31 Oct 2019")).toBeVisible();

  await rerender(
    <KeysetDetail keyset={{ ...katLich, thumbnail: "", gb_launch: null, gb_end: null }} />,
  );
  await expect.element(page.getByText("IC posted 31 Oct 2019")).toBeVisible();
  await expect.element(page.getByText("7 Jan until 31 Jan 2020")).not.toBeInTheDocument();

  await rerender(
    <KeysetDetail keyset={{ ...katLich, thumbnail: "", gb_launch: null, gb_end: "2020-01-31" }} />,
  );
  await expect.element(page.getByText("Until 31 Jan 2020")).toBeVisible();
  await expect.element(page.getByText("IC posted 31 Oct 2019")).toBeVisible();
});

test("shipping status is shown only when the keyset has shipped", async () => {
  const { rerender } = await page.renderWithProviders(
    <KeysetDetail keyset={{ ...katLich, thumbnail: "", shipped: true }} />,
  );
  await expect.element(page.getByText("Closed", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Shipped", { exact: true })).toBeVisible();

  await rerender(
    <KeysetDetail
      keyset={{
        ...katLich,
        thumbnail: "",
        shipped: false,
        ship_date: "2021-04-01",
        ship_date_precision: "day",
      }}
    />,
  );
  await expect.element(page.getByText("Closed", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Shipped", { exact: true })).not.toBeInTheDocument();
  await expect
    .element(page.getByText("Shipped 1 Apr 2021", { exact: true }))
    .not.toBeInTheDocument();

  await rerender(<KeysetDetail keyset={{ ...katLich, thumbnail: "", shipped: null }} />);
  await expect.element(page.getByText("Closed", { exact: true })).toBeVisible();
  await expect.element(page.getByText("Shipped", { exact: true })).not.toBeInTheDocument();
});

test.each([
  { precision: "day", date: "2021-04-01", label: "Shipped 1 Apr 2021" },
  { precision: "month", date: "2021-04-01", label: "Shipped Apr 2021" },
  { precision: "quarter", date: "2021-04-01", label: "Shipped Q2 2021" },
  { precision: "year", date: "2021-01-01", label: "Shipped 2021" },
] as const)(
  "shows the shipping date at $precision precision",
  async ({ precision, date, label }) => {
    await page.renderWithProviders(
      <KeysetDetail
        keyset={{
          ...katLich,
          thumbnail: "",
          shipped: true,
          ship_date: date,
          ship_date_precision: precision,
        }}
      />,
    );
    await expect.element(page.getByText(label, { exact: true })).toBeVisible();
  },
);

test("failed saved-set refetches keep cached controls and report retryable snackbars", async () => {
  let failing = false;
  let requests = 0;
  network.use(
    http.get("*/rest/v1/user_keysets", () => {
      requests += 1;
      return failing
        ? HttpResponse.json({ message: "Unavailable" }, { status: 400 })
        : HttpResponse.json([{ category: "bought" }]);
    }),
  );
  using log = vi.spyOn(console, "error").mockImplementation(() => {});
  const supabase = createClient<Database>("https://example.test", "test-publishable-key", {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const accountId = "00000000-0000-4000-8000-000000000001";
  const { queryClient } = await page.renderWithProviders(
    <>
      <DetailActions
        keysetId={katLich.id}
        accountId={accountId}
        supabase={supabase}
        shareUrl={shareUrl}
        seedColor={katLich.seed_color}
      />
      <SnackbarHost />
    </>,
  );
  const bought = page.getByRole("button", { name: "Bought", exact: true });
  await expect.element(bought).toBePressed();

  failing = true;
  await queryClient.invalidateQueries({ queryKey: savedSetMembershipKey(accountId, katLich.id) });
  const notification = page.getByRole("region", { name: "Notifications" });
  const error = notification.getByText("Could not load saved-set status.", { exact: true });
  await expect.element(error).toBeVisible();
  await expect.element(bought).toBePressed();
  await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
  await expect.element(page.getByRole("progressbar")).not.toBeInTheDocument();

  const previousRequests = requests;
  await notification.getByRole("button", { name: "Retry" }).click();
  await expect.poll(() => requests, { timeout: 5000 }).toBe(previousRequests + 2);
  await expect.element(error).toBeVisible();
  failing = false;
  await notification.getByRole("button", { name: "Retry" }).click();
  await expect.element(error).not.toBeInTheDocument();
  await expect.element(bought).toBePressed();
  expect(log).toHaveBeenCalled();
});

function SavedSetsExample() {
  const [selected, setSelected] = useState<Array<UserKeysetCategory>>([]);
  return (
    <KeysetDetail
      keyset={{ ...katLich, thumbnail: "", seed_color: null }}
      actions={
        <SavedSetButtons
          keysetId={katLich.id}
          shareUrl={shareUrl}
          selected={selected}
          seedColor={katLich.seed_color}
          onToggle={({ category, selected: wasSelected }) =>
            setSelected((previous) =>
              wasSelected ? previous.filter((item) => item !== category) : [...previous, category],
            )
          }
        />
      }
    />
  );
}

test("saved-set actions retain their selection across responsive layouts", async () => {
  onTestFinished(async () => {
    await page.viewport(1280, 800);
  });
  await page.viewport(904, 800);
  await page.renderWithProviders(<SavedSetsExample />);
  await expect.element(page.getByRole("toolbar", { name: "Keyset actions" })).toBeVisible();
  await page.getByRole("button", { name: "Favourite" }).click();
  await expect.element(page.getByRole("button", { name: "Favourite" })).toBePressed();

  await page.viewport(905, 800);
  await expect.element(page.getByRole("toolbar", { name: "Keyset actions" })).toBeVisible();
  const favourite = page.getByRole("button", { name: "Favourite" });
  await expect.element(favourite).toBePressed();
  await favourite.click();
  await userEvent.keyboard("{ArrowDown}{Enter}");
  await expect.element(page.getByRole("button", { name: "Bought" })).toBePressed();

  await page.viewport(904, 800);
  await expect.element(page.getByRole("toolbar", { name: "Keyset actions" })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Favourite" })).not.toBePressed();
  await expect.element(page.getByRole("button", { name: "Bought" })).toBePressed();
});

test("the seed-colour action updates the preference shown in the dialog", async () => {
  await page.renderWithProviders(
    <>
      <SavedSetsExample />
      <PreferencesAction />
    </>,
  );
  const seed = page.getByRole("button", { name: "Seed colour" });
  await seed.click();
  await page.getByRole("button", { name: "Preferences" }).click();
  await page.getByRole("tab", { name: "Seed colour" }).click();
  await expect.element(page.getByRole("textbox", { name: "Hex colour" })).toHaveValue("#493C59");
});

test("a keyset without a seed colour cannot change the preference", async () => {
  await page.renderWithProviders(
    <>
      <SavedSetButtons
        keysetId={katLich.id}
        shareUrl={shareUrl}
        selected={[]}
        seedColor={null}
        onToggle={() => {}}
      />
      <PreferencesAction />
    </>,
  );
  const action = page.getByRole("button", { name: "Seed colour" });
  await expect.element(action).toHaveAttribute("aria-disabled", "true");
  action.element().focus();
  await userEvent.keyboard("{Enter}");
  await page.getByRole("button", { name: "Preferences" }).click();
  await page.getByRole("tab", { name: "Seed colour" }).click();
  await expect.element(page.getByRole("textbox", { name: "Hex colour" })).toHaveValue("#009688");
});
