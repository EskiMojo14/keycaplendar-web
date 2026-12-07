import { http, HttpResponse } from "msw";
import { Suspense } from "react";
import { network } from "virtual:msw";
import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { Button } from "#/shared/components/buttons/button";
import { KatLich } from "#test/common/fixtures/kat-lich";

import { KeysetCard } from ".";

test("palette stylesheet loading keeps card actions visible and keyboard-accessible", async () => {
  const canvas = document.createElement("canvas");
  canvas.width = 2;
  canvas.height = 2;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D context unavailable");
  context.fillStyle = "#ff0000";
  context.fillRect(0, 0, 2, 2);
  const thumbnail = canvas.toDataURL();
  const paletteRequested = Promise.withResolvers<void>();
  const releasePalette = Promise.withResolvers<void>();
  network.use(
    http.get("*/palettes/v1/ff0000.css", async () => {
      paletteRequested.resolve();
      await releasePalette.promise;
      return new HttpResponse("", { headers: { "Content-Type": "text/css" } });
    }),
  );
  const open = vi.fn<() => void>();
  const save = vi.fn<() => void>();

  try {
    await page.render(
      <Suspense fallback={<p>Loading keyset</p>}>
        <KeysetCard
          keyset={{ ...KatLich, thumbnail }}
          onOpen={open}
          actions={<Button onClick={save}>Add to favourites</Button>}
        />
      </Suspense>,
    );
    await paletteRequested.promise;
    await userEvent.tab();
    await expect.element(page.getByRole("button", { name: "KAT Lich" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(open).toHaveBeenCalledOnce();
    await userEvent.tab();
    await expect.element(page.getByRole("button", { name: "Add to favourites" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(save).toHaveBeenCalledOnce();
    expect(open).toHaveBeenCalledOnce();
  } finally {
    releasePalette.resolve();
  }
});
