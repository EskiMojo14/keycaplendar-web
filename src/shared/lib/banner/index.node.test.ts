import { expect, test, vi } from "vite-plus/test";

import { makeStore } from "#/shared/store";

import {
  bannerActioned,
  bannerRemoved,
  bannersCleared,
  selectBanners,
  selectQueuedBanner,
  showBanner,
} from ".";

test("queues banners in order with defaults", () => {
  const store = makeStore();
  store.dispatch(showBanner("First"));
  store.dispatch(
    showBanner({
      message: "Second",
      icon: "warning",
      tone: "error",
      actions: [{ label: "Continue as a guest" }, { label: "Sign in", onClick: () => {} }],
    }),
  );

  expect(selectBanners(store.getState())).toMatchObject([
    { message: "First", tone: "standard", sound: "notification", actions: [] },
    {
      message: "Second",
      icon: "warning",
      tone: "error",
      actions: [{ label: "Continue as a guest" }, { label: "Sign in" }],
    },
  ]);
  expect(selectQueuedBanner(store.getState())).toMatchObject({ message: "First" });
});

const twoActions = () => ({ guest: vi.fn<() => void>(), signIn: vi.fn<() => void>() });

test("runs only the chosen button's callback, once", () => {
  const store = makeStore();
  const first = twoActions();
  const second = twoActions();
  const show = ({ guest, signIn }: ReturnType<typeof twoActions>) =>
    store.dispatch(
      showBanner({
        message: "Please sign in again.",
        actions: [
          { label: "Continue as a guest", onClick: guest },
          { label: "Sign in", onClick: signIn },
        ],
      }),
    );

  const firstId = show(first);
  const secondId = show(second);
  store.dispatch(bannerActioned({ id: secondId, index: 0 }));
  store.dispatch(bannerActioned({ id: firstId, index: 1 }));
  // Repeats are ignored once the banner and its callbacks are gone.
  store.dispatch(bannerActioned({ id: firstId, index: 1 }));

  expect(first.signIn).toHaveBeenCalledOnce();
  expect(first.guest).not.toHaveBeenCalled();
  expect(second.guest).toHaveBeenCalledOnce();
  expect(second.signIn).not.toHaveBeenCalled();
  expect(selectBanners(store.getState())).toEqual([]);
});

test("owner removal and clearing discard callbacks without running them", () => {
  const store = makeStore();
  const removed = twoActions();
  const cleared = twoActions();
  const show = ({ guest, signIn }: ReturnType<typeof twoActions>) =>
    store.dispatch(
      showBanner({
        message: "Notice",
        actions: [
          { label: "Later", onClick: guest },
          { label: "Fix", onClick: signIn },
        ],
      }),
    );

  const removedId = show(removed);
  store.dispatch(bannerRemoved(removedId));
  store.dispatch(bannerActioned({ id: removedId, index: 1 }));
  const clearedId = show(cleared);
  store.dispatch(bannersCleared());
  store.dispatch(bannerActioned({ id: clearedId, index: 0 }));

  for (const callback of [removed.guest, removed.signIn, cleared.guest, cleared.signIn]) {
    expect(callback).not.toHaveBeenCalled();
  }
  expect(selectBanners(store.getState())).toEqual([]);
});

test("rejects empty messages and labels without queuing", () => {
  const store = makeStore();
  expect(() => store.dispatch(showBanner(" "))).toThrow(TypeError);
  expect(() =>
    store.dispatch(showBanner({ message: "Notice", actions: [{ label: "OK" }, { label: "\n" }] })),
  ).toThrow(TypeError);
  expect(selectBanners(store.getState())).toEqual([]);
});
