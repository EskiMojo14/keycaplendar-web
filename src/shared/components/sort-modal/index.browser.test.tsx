import { expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { WebHaptics } from "web-haptics";

import { HapticsContext, SoundContext } from "#/shared/components/prefs/context";

import { SortModal } from ".";
import type { SortOption, SortSelection } from ".";

const options: ReadonlyArray<SortOption<"name">> = [
  {
    value: "name",
    label: "Name",
    defaultOrder: "asc",
    order: { asc: { label: "A-Z" }, desc: { label: "Z-A" } },
  },
];

test("reselecting the current order does not change it or play selection feedback", async () => {
  using start = vi.spyOn(AudioBufferSourceNode.prototype, "start");
  using haptic = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  const onChange = vi.fn<(selection: SortSelection<"name">) => void>();
  await page.render(
    <SoundContext value={{ sound: true, setSound: () => {} }}>
      <HapticsContext value={{ haptics: true, setHaptics: () => {} }}>
        <SortModal
          label="Sort items"
          sortByLabel="Sort by"
          orderLabel="Sort order"
          options={options}
          sortBy="name"
          sortDir="asc"
          onChange={onChange}
        />
      </HapticsContext>
    </SoundContext>,
  );
  await page.getByRole("button", { name: "Sort items" }).click();
  await page.getByRole("button", { name: "A-Z" }).click();
  expect(onChange).not.toHaveBeenCalled();
  expect(haptic).not.toHaveBeenCalled();
  expect(start).not.toHaveBeenCalled();

  await page.getByRole("button", { name: "Z-A" }).click();
  expect(onChange).toHaveBeenCalledExactlyOnceWith({ sortBy: "name", sortDir: "desc" });
  expect(haptic).toHaveBeenCalledOnce();
  await vi.waitFor(() => {
    expect(start).toHaveBeenCalledTimes(1);
  });
});
