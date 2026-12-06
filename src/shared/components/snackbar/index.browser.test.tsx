import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { Provider } from "react-redux";
import { expect, onTestFinished, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import type { FabProps } from "#/shared/components/buttons/fab";
import { NavigationRail, NavigationRailLayout } from "#/shared/components/navigation-rail";
import { MdSymbol } from "#/shared/components/symbol";
import {
  showSnackbar,
  snackbarActioned,
  snackbarDismissed,
  snackbarsCleared,
} from "#/shared/lib/snackbar";
import { makeStore } from "#/shared/store";

import { SnackbarHost } from "./index";

function setupTimers() {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  onTestFinished(() => {
    vi.useRealTimers();
  });
}

test("queues messages and gives each its full duration", async () => {
  setupTimers();
  const { store } = await page.renderWithProviders(<SnackbarHost />);
  store.dispatch(showSnackbar("First update"));
  const cancelled = store.dispatch(showSnackbar("Cancelled update"));
  store.dispatch(showSnackbar("Second update"));
  store.dispatch(snackbarDismissed(cancelled));

  await expect.element(page.getByText("First update", { exact: true })).toBeVisible();
  await vi.advanceTimersByTimeAsync(5000);
  await expect.element(page.getByText("Second update", { exact: true })).toBeVisible();
  await vi.advanceTimersByTimeAsync(4999);
  await expect.element(page.getByText("Second update", { exact: true })).toBeVisible();
  await vi.advanceTimersByTimeAsync(1);
  await expect.element(page.getByText("Second update", { exact: true })).not.toBeInTheDocument();
});

test("plays the configured notification or error sound when shown", async () => {
  using fetchSound = vi.spyOn(globalThis, "fetch");
  using start = vi.spyOn(AudioBufferSourceNode.prototype, "start");
  const store = makeStore();
  await page.render(
    <Provider store={store}>
      <SnackbarHost />
    </Provider>,
  );
  const failed = store.dispatch(showSnackbar({ message: "Could not save", sound: "error" }));

  await expect.element(page.getByText("Could not save", { exact: true })).toBeVisible();
  await expect.poll(() => start.mock.calls.length).toBe(1);
  expect(fetchSound).toHaveBeenLastCalledWith(expect.stringContaining("alert_error"));

  store.dispatch(snackbarDismissed(failed));
  store.dispatch(showSnackbar("Saved"));
  await expect.element(page.getByText("Saved", { exact: true })).toBeVisible();
  await expect.poll(() => start.mock.calls.length).toBe(2);
  // The notification sound may already be cached by earlier tests, so compare the played buffers.
  const [errorBuffer, notificationBuffer] = start.mock.contexts.map((source) =>
    source instanceof AudioBufferSourceNode ? source.buffer : undefined,
  );
  expect(notificationBuffer).not.toBe(errorBuffer);
});

test("a silent notification does not play an additional sound", async () => {
  using start = vi.spyOn(AudioBufferSourceNode.prototype, "start");
  const { store } = await page.renderWithProviders(<SnackbarHost />, {
    preferences: { sound: true },
  });
  store.dispatch(showSnackbar({ message: "Access updated", sound: "none" }));
  await expect.element(page.getByText("Access updated", { exact: true })).toBeVisible();
  expect(start).not.toHaveBeenCalled();
});

test("pauses on focus and hover and restores focus after dismissal", async () => {
  setupTimers();
  const store = makeStore();
  await page.render(
    <Provider store={store}>
      <button
        onClick={() => store.dispatch(showSnackbar({ message: "Saved", showCloseButton: true }))}
      >
        Save
      </button>
      <SnackbarHost />
    </Provider>,
  );
  const trigger = page.getByRole("button", { name: "Save" });
  await trigger.click();
  const close = page.getByRole("button", { name: "Dismiss notification" });
  await expect.element(close).toBeVisible();
  await vi.advanceTimersByTimeAsync(2000);
  await close.hover();
  await vi.advanceTimersByTimeAsync(10_000);
  await expect.element(close).toBeVisible();
  await trigger.hover();
  await userEvent.tab();
  await expect.element(close).toHaveFocus();
  await vi.advanceTimersByTimeAsync(10_000);
  await expect.element(close).toBeVisible();
  await userEvent.keyboard("{Enter}");
  await expect.element(close).not.toBeInTheDocument();
  await expect.element(trigger).toHaveFocus();
});

test("persistent action messages are not light-dismissed and invoke their action once", async () => {
  const store = makeStore();
  const undo = vi.fn<() => void>();
  await page.render(
    <Provider store={store}>
      <button>Outside</button>
      <SnackbarHost />
    </Provider>,
  );
  store.dispatch(
    showSnackbar({ message: "Item removed", action: { label: "Undo", onClick: undo } }),
  );
  const action = page.getByRole("button", { name: "Undo" });
  await expect.element(action).toBeVisible();
  await page.getByRole("button", { name: "Outside" }).click();
  await userEvent.keyboard("{Escape}");
  await expect.element(action).toBeVisible();
  await action.click();
  expect(undo).toHaveBeenCalledOnce();
  await expect.element(action).not.toBeInTheDocument();
});

test("clearing messages unregisters their action callbacks", async () => {
  const store = makeStore();
  const undo = vi.fn<() => void>();
  await page.render(
    <Provider store={store}>
      <SnackbarHost />
    </Provider>,
  );
  const id = store.dispatch(
    showSnackbar({ message: "Item removed", action: { label: "Undo", onClick: undo } }),
  );
  await expect.element(page.getByRole("button", { name: "Undo" })).toBeVisible();
  store.dispatch(snackbarsCleared());
  store.dispatch(snackbarActioned(id));
  expect(undo).not.toHaveBeenCalled();
  await expect.element(page.getByRole("button", { name: "Undo" })).not.toBeInTheDocument();
});

test("defers messages and their timer while a modal dialog is open", async () => {
  setupTimers();
  const store = makeStore();
  await page.render(
    <Provider store={store}>
      <button onClick={() => document.querySelector("dialog")?.showModal()}>Open editor</button>
      <dialog aria-label="Editing">
        <form method="dialog">
          <button>Finish editing</button>
        </form>
      </dialog>
      <SnackbarHost />
    </Provider>,
  );
  await page.getByRole("button", { name: "Open editor" }).click();
  store.dispatch(showSnackbar({ message: "Saved after editing", showCloseButton: true }));
  await vi.advanceTimersByTimeAsync(10_000);
  await expect.element(page.getByText("Saved after editing", { exact: true })).not.toBeVisible();
  await page.getByRole("button", { name: "Finish editing" }).click();
  const close = page.getByRole("button", { name: "Dismiss notification" });
  await expect.element(close).toBeVisible();
  await vi.advanceTimersByTimeAsync(5000);
  await expect.element(close).not.toBeInTheDocument();
});

test("announces messages using the live-region fallback", async () => {
  const original = Object.getOwnPropertyDescriptor(document, "ariaNotify");
  Object.defineProperty(document, "ariaNotify", { configurable: true, value: undefined });
  onTestFinished(() => {
    if (original) Object.defineProperty(document, "ariaNotify", original);
    else Reflect.deleteProperty(document, "ariaNotify");
  });
  const store = makeStore();
  await page.render(
    <Provider store={store}>
      <SnackbarHost />
    </Provider>,
  );
  store.dispatch(
    showSnackbar({ message: "Item removed", action: { label: "Undo", onClick: () => {} } }),
  );
  await expect
    .element(page.getByRole("status"))
    .toHaveTextContent("Item removed Actions available.");
});

test("rejects invalid messages and durations without queueing", () => {
  const store = makeStore();
  expect(() => store.dispatch(showSnackbar(" "))).toThrow("must not be empty");
  expect(() =>
    store.dispatch(showSnackbar({ message: "Saved", action: { label: " ", onClick: () => {} } })),
  ).toThrow("must not be empty");
  expect(() => store.dispatch(showSnackbar({ message: "Saved", duration: 3999 }))).toThrow(
    "between 4000 and 10000",
  );
  expect(() => store.dispatch(showSnackbar({ message: "Saved", duration: Number.NaN }))).toThrow(
    "between 4000 and 10000",
  );
  expect(store.getState().snackbar).toEqual([]);
});

test("renders messages queued before hydration without a mismatch", async () => {
  const store = makeStore();
  const container = document.createElement("div");
  document.body.append(container);
  onTestFinished(() => container.remove());
  const app = (
    <Provider store={store}>
      <SnackbarHost />
    </Provider>
  );
  container.innerHTML = renderToString(app);
  store.dispatch(showSnackbar({ message: "Queued before hydration", duration: null }));
  const onRecoverableError = vi.fn<(error: unknown) => void>();
  const root = hydrateRoot(container, app, { onRecoverableError });
  onTestFinished(() => root.unmount());
  await expect.element(page.getByRole("button", { name: "Dismiss notification" })).toBeVisible();
  expect(onRecoverableError).not.toHaveBeenCalled();
});

test.each([
  { width: 320, snackbarWidth: 288 },
  { width: 390, snackbarWidth: 358 },
  { width: 904, snackbarWidth: 872 },
  { width: 905, snackbarWidth: 344 },
  { width: 1280, snackbarWidth: 344 },
])("fits a short snackbar within a $width px viewport", async ({ width, snackbarWidth }) => {
  await page.viewport(width, 800);
  onTestFinished(async () => {
    await page.viewport(1280, 800);
  });
  const store = makeStore();
  await page.render(
    <Provider store={store}>
      <SnackbarHost />
    </Provider>,
  );
  store.dispatch(showSnackbar({ message: "Saved", duration: null }));
  const close = page.getByRole("button", { name: "Dismiss notification" });
  await expect.element(close).toBeVisible();
  const snackbar = close.element().closest("[popover]");
  expect(snackbar).not.toBeNull();
  expect(snackbar?.getBoundingClientRect().width).toBeCloseTo(snackbarWidth, 0);
  expect(snackbar?.getBoundingClientRect().left).toBeCloseTo(16, 0);
  await close.click();
  await expect.element(close).not.toBeInTheDocument();
});

test.each([390, 904])("keeps the snackbar above navigation and FAB at %i px", async (width) => {
  await page.viewport(width, 844);
  onTestFinished(async () => {
    await page.viewport(1280, 800);
  });
  const store = makeStore();
  await page.render(
    <Provider store={store}>
      <NavigationRailLayout
        navigation={
          <NavigationRail
            aria-label="Primary"
            fabProps={{
              size: "large",
              "aria-label": "Create plan",
              icon: <MdSymbol>add</MdSymbol>,
            }}
          />
        }
      >
        <SnackbarHost />
      </NavigationRailLayout>
    </Provider>,
  );
  store.dispatch(showSnackbar({ message: "Changes saved", duration: null }));
  const close = page.getByRole("button", { name: "Dismiss notification" });
  const navigation = page.getByRole("navigation", { name: "Primary" });
  const fab = page.getByRole("button", { name: "Create plan" });
  await expect.element(close).toBeVisible();
  await expect.element(fab).toBeVisible();
  await expect
    .poll(() => close.element().getBoundingClientRect().bottom)
    .toBeLessThan(navigation.element().getBoundingClientRect().top);
  await expect
    .poll(() => close.element().getBoundingClientRect().bottom)
    .toBeLessThan(fab.element().getBoundingClientRect().top);
});

test.each([
  { width: 390, motion: "expressive" },
  { width: 904, motion: "standard" },
])(
  "keeps clearance above a departing large FAB at $width px until its exit finishes",
  async ({ width, motion }) => {
    await page.viewport(width, 844);
    onTestFinished(async () => {
      await page.viewport(1280, 800);
    });
    const store = makeStore();
    const fabProps: FabProps = {
      size: "large",
      "aria-label": "Create plan",
      icon: <MdSymbol>add</MdSymbol>,
    };
    const renderLayout = (showFab: boolean) => (
      <Provider store={store}>
        <div data-motion={motion}>
          <NavigationRailLayout
            navigation={
              <NavigationRail aria-label="Primary" fabProps={showFab ? fabProps : null} />
            }
          >
            <SnackbarHost />
          </NavigationRailLayout>
        </div>
      </Provider>
    );
    const { rerender } = await page.render(renderLayout(true));
    store.dispatch(showSnackbar({ message: "Changes saved", duration: null }));
    const close = page.getByRole("button", { name: "Dismiss notification" });
    const navigation = page.getByRole("navigation", { name: "Primary" });
    const button = page.getByRole("button", { name: "Create plan" });
    await expect.element(close).toBeVisible();
    await expect.element(button).toBeVisible();
    const fabElement = button.element();
    await Promise.all(
      navigation
        .element()
        .getAnimations({ subtree: true })
        .map((a) => a.finished),
    );
    const snackbar = close.element().closest("[popover]");
    if (!snackbar) throw new Error("Expected an open snackbar.");
    await Promise.all(snackbar.getAnimations().map((animation) => animation.finished));

    await rerender(renderLayout(false));
    const navigationAnimations = navigation.element().getAnimations({ subtree: true });
    const animations = [...navigationAnimations, ...snackbar.getAnimations()];
    expect(animations.length).toBeGreaterThan(0);
    const duration = Math.max(
      ...navigationAnimations.map((animation) => {
        const time = animation.effect?.getComputedTiming().duration;
        return typeof time === "number" ? time : 0;
      }),
    );
    expect(duration).toBeGreaterThan(0);
    const originalBottom = snackbar.getBoundingClientRect().bottom;
    let halfwayBottom = originalBottom;
    for (const animation of animations) animation.pause();
    for (const progress of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      for (const animation of animations) {
        animation.currentTime = duration * progress;
      }
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      expect(fabElement.isConnected).toBe(true);
      expect(
        fabElement.getBoundingClientRect().top - snackbar.getBoundingClientRect().bottom,
      ).toBeGreaterThanOrEqual(15);
      if (progress === 0.5) halfwayBottom = snackbar.getBoundingClientRect().bottom;
    }
    expect(halfwayBottom).toBeGreaterThan(originalBottom + 1);

    for (const animation of animations) animation.finish();
    await expect.poll(() => fabElement.isConnected).toBe(false);
    await expect
      .poll(
        () =>
          navigation.element().getBoundingClientRect().top -
          snackbar.getBoundingClientRect().bottom,
      )
      .toBeCloseTo(16, 0);
  },
);

test.each([
  { width: 390, motion: "expressive" },
  { width: 904, motion: "standard" },
])(
  "moves a snackbar upward without overlapping an appearing FAB at $width px",
  async ({ width, motion }) => {
    await page.viewport(width, 844);
    onTestFinished(async () => {
      await page.viewport(1280, 800);
    });
    const store = makeStore();
    const fabProps: FabProps = {
      size: "large",
      "aria-label": "Create plan",
      icon: <MdSymbol>add</MdSymbol>,
    };
    const renderLayout = (showFab: boolean) => (
      <Provider store={store}>
        <div data-motion={motion}>
          <NavigationRailLayout
            navigation={
              <NavigationRail aria-label="Primary" fabProps={showFab ? fabProps : null} />
            }
          >
            <SnackbarHost />
          </NavigationRailLayout>
        </div>
      </Provider>
    );
    const { rerender } = await page.render(renderLayout(false));
    store.dispatch(showSnackbar({ message: "Changes saved", duration: null }));
    const close = page.getByRole("button", { name: "Dismiss notification" });
    await expect.element(close).toBeVisible();
    const snackbar = close.element().closest("[popover]");
    if (!snackbar) throw new Error("Expected an open snackbar.");
    await Promise.all(snackbar.getAnimations().map((animation) => animation.finished));
    const originalBottom = snackbar.getBoundingClientRect().bottom;

    await rerender(renderLayout(true));
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    const navigation = page.getByRole("navigation", { name: "Primary" }).element();
    const fabElement = page.getByRole("button", { name: "Create plan" }).element();
    const navigationAnimations = navigation.getAnimations({ subtree: true });
    const animations = [...navigationAnimations, ...snackbar.getAnimations()];
    const duration = Math.max(
      ...navigationAnimations.map((animation) => {
        const time = animation.effect?.getComputedTiming().duration;
        return typeof time === "number" ? time : 0;
      }),
    );
    expect(duration).toBeGreaterThan(0);
    let halfwayBottom = originalBottom;
    for (const animation of animations) animation.pause();
    for (const progress of [0.1, 0.3, 0.5, 0.7, 0.9]) {
      for (const animation of animations) animation.currentTime = duration * progress;
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
      const gap = fabElement.getBoundingClientRect().top - snackbar.getBoundingClientRect().bottom;
      expect(gap, `FAB overlap at ${progress * 100}%`).toBeGreaterThanOrEqual(0);
      if (progress === 0.5) halfwayBottom = snackbar.getBoundingClientRect().bottom;
    }
    expect(halfwayBottom).toBeLessThan(originalBottom - 1);
    for (const animation of animations) animation.finish();
  },
);

test("keeps snackbar actions reachable when a message exceeds the available height", async () => {
  await page.viewport(390, 320);
  onTestFinished(async () => {
    await page.viewport(1280, 800);
  });
  const store = makeStore();
  const undo = vi.fn<() => void>();
  await page.render(
    <Provider store={store}>
      <NavigationRailLayout navigation={<NavigationRail aria-label="Primary" />}>
        <SnackbarHost />
      </NavigationRailLayout>
    </Provider>,
  );
  store.dispatch(
    showSnackbar({
      message: "An update was saved. ".repeat(100),
      action: { label: "Undo", onClick: undo },
    }),
  );
  const action = page.getByRole("button", { name: "Undo" });
  const close = page.getByRole("button", { name: "Dismiss notification" });
  const navigation = page.getByRole("navigation", { name: "Primary" });
  await expect.element(action).toBeVisible();
  await expect.element(close).toBeVisible();
  await expect
    .poll(() => action.element().getBoundingClientRect().bottom)
    .toBeLessThan(navigation.element().getBoundingClientRect().top);
  await action.click();
  expect(undo).toHaveBeenCalledOnce();
});

test("keeps snackbar controls reachable with enlarged text and a long action label", async () => {
  await page.viewport(320, 500);
  const previousFontSize = document.documentElement.style.fontSize;
  document.documentElement.style.fontSize = "200%";
  onTestFinished(async () => {
    document.documentElement.style.fontSize = previousFontSize;
    await page.viewport(1280, 800);
  });
  const store = makeStore();
  await page.render(
    <Provider store={store}>
      <NavigationRailLayout navigation={<NavigationRail aria-label="Primary" />}>
        <SnackbarHost />
      </NavigationRailLayout>
    </Provider>,
  );
  store.dispatch(
    showSnackbar({
      message: "An update was saved. ".repeat(100),
      action: { label: "Undo the latest change to this item", onClick: () => {} },
    }),
  );
  const action = page.getByRole("button", { name: "Undo the latest change to this item" });
  const close = page.getByRole("button", { name: "Dismiss notification" });
  const navigation = page.getByRole("navigation", { name: "Primary" });
  await expect.element(action).toBeVisible();
  await expect.element(close).toBeVisible();
  await expect
    .poll(() =>
      Math.max(
        action.element().getBoundingClientRect().bottom,
        close.element().getBoundingClientRect().bottom,
      ),
    )
    .toBeLessThan(navigation.element().getBoundingClientRect().top);
  await close.click();
  await expect.element(close).not.toBeInTheDocument();
});

test.each([
  { width: 905, direction: "ltr" },
  { width: 905, direction: "rtl" },
  { width: 1280, direction: "ltr" },
  { width: 1440, direction: "rtl" },
] as const)(
  "aligns the snackbar to the content start beside the rail at $width px in $direction",
  async ({ width, direction }) => {
    await page.viewport(width, 800);
    onTestFinished(async () => {
      await page.viewport(1280, 800);
    });
    const store = makeStore();
    await page.render(
      <Provider store={store}>
        <div dir={direction}>
          <NavigationRailLayout navigation={<NavigationRail aria-label="Primary" />}>
            <SnackbarHost />
          </NavigationRailLayout>
        </div>
      </Provider>,
    );
    store.dispatch(showSnackbar({ message: "Changes saved", duration: null }));
    const message = page.getByText("Changes saved", { exact: true });
    const navigation = page.getByRole("navigation", { name: "Primary" });
    await expect.element(message).toBeVisible();
    await expect
      .poll(() => {
        const text = message.element().getBoundingClientRect();
        const rail = navigation.element().getBoundingClientRect();
        return direction === "ltr" ? text.left - rail.right : rail.left - text.right;
      })
      .toBeCloseTo(32, 0);
  },
);
