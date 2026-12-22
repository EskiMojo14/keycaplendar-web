import { expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { holdCssTransitions } from "./view-transitions";

function flushStyle(element: Element) {
  return getComputedStyle(element).opacity;
}

async function startTransition() {
  await page.render(
    <div data-testid="box" style={{ opacity: 1, transition: "opacity 1s linear" }}>
      Box
    </div>,
  );
  const box = page.getByTestId("box").element();
  if (!(box instanceof HTMLElement)) throw new Error("Box not rendered");
  // Style must be computed before and after the change to start the transition.
  flushStyle(box);
  box.style.opacity = "0";
  flushStyle(box);
  const [transition] = box.getAnimations();
  if (!(transition instanceof CSSTransition)) throw new Error("No transition started");
  return { box, transition };
}

test("running CSS transitions wait for the update before they continue", async () => {
  const { transition } = await startTransition();
  const update = Promise.withResolvers<string>();

  const held = holdCssTransitions(() => update.promise);
  expect(transition.playState).toBe("paused");
  const pausedAt = Number(transition.currentTime);
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  expect(Number(transition.currentTime)).toBe(pausedAt);

  update.resolve("done");
  await expect(held).resolves.toBe("done");
  expect(transition.playState).toBe("running");
});

test("transitions resume when the update fails", async () => {
  const { transition } = await startTransition();

  await expect(
    holdCssTransitions(() => Promise.reject(new Error("Update failed"))),
  ).rejects.toThrow("Update failed");
  expect(transition.playState).toBe("running");
});

test("a transition replaced during the update is not restarted", async () => {
  const { box, transition } = await startTransition();

  await holdCssTransitions(() => {
    box.style.transition = "none";
    box.style.opacity = "1";
    flushStyle(box);
  });
  expect(transition.playState).toBe("idle");
  expect(box.getAnimations()).toEqual([]);
});
