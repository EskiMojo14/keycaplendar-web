import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { SoundContext } from "#/shared/components/prefs/context";
import { Switch } from "#/shared/components/switch";

function SoundSwitch({ sound }: { sound: boolean }) {
  const [checked, setChecked] = useState(false);

  return (
    <SoundContext value={{ sound, setSound: () => {} }}>
      <Switch aria-label="Wi-Fi" checked={checked} onCheckedChange={setChecked} />
    </SoundContext>
  );
}

test("plays interaction sounds while the preference is on", async () => {
  using start = vi.spyOn(AudioBufferSourceNode.prototype, "start");
  await page.render(<SoundSwitch sound />);

  await page.getByRole("switch", { name: "Wi-Fi" }).click();

  await expect.poll(() => start.mock.calls.length).toBe(1);
});

test("stays silent while the preference is off", async () => {
  using start = vi.spyOn(AudioBufferSourceNode.prototype, "start");
  using fetchSound = vi.spyOn(globalThis, "fetch");
  await page.render(<SoundSwitch sound={false} />);

  const control = page.getByRole("switch", { name: "Wi-Fi" });
  await control.click();
  await expect.element(control).toBeChecked();

  expect(fetchSound).not.toHaveBeenCalled();
  expect(start).not.toHaveBeenCalled();
});
