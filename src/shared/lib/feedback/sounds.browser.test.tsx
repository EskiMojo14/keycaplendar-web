import { useState } from "react";
import { expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";
import { WebHaptics } from "web-haptics";

import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { HapticsContext, SoundContext } from "#/shared/components/prefs/context";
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

  await vi.waitFor(() => {
    expect(start).toHaveBeenCalledTimes(1);
  });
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

test("suppressing a toggle sound leaves selection haptics and ordinary toggle sounds intact", async () => {
  using start = vi.spyOn(AudioBufferSourceNode.prototype, "start");
  using haptic = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  await page.render(
    <SoundContext value={{ sound: true, setSound: () => {} }}>
      <HapticsContext value={{ haptics: true, setHaptics: () => {} }}>
        <Button selected={false}>Normal</Button>
        <IconButton tooltip="Confirmed" icon="Edit" selected={false} selectionSound={false} />
      </HapticsContext>
    </SoundContext>,
  );
  await page.getByRole("button", { name: "Normal" }).click();
  await vi.waitFor(() => {
    expect(start).toHaveBeenCalledTimes(1);
  });
  await page.getByRole("button", { name: "Confirmed" }).click();
  expect(start).toHaveBeenCalledOnce();
  expect(haptic).toHaveBeenCalledTimes(2);
});
