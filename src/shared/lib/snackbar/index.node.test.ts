import { expect, test, vi } from "vite-plus/test";

import { makeStore } from "#/shared/store";

import {
  selectSnackbars,
  showSnackbar,
  snackbarActioned,
  snackbarDismissed,
  snackbarsCleared,
} from ".";

test("appends messages in order with plain and action duration defaults", () => {
  const store = makeStore();
  store.dispatch(showSnackbar("First update"));
  store.dispatch(showSnackbar({ message: "Second update", duration: undefined }));
  store.dispatch(
    showSnackbar({ message: "Item removed", action: { label: "Undo", onClick: () => {} } }),
  );

  expect(selectSnackbars(store.getState())).toMatchObject([
    { message: "First update", duration: 5000 },
    { message: "Second update", duration: 5000 },
    { message: "Item removed", duration: null, showCloseButton: true },
  ]);
});

test("actions target their own callbacks and only run once when several are queued", () => {
  const store = makeStore();
  const undoFirst = vi.fn<() => void>();
  const undoSecond = vi.fn<() => void>();
  const first = store.dispatch(
    showSnackbar({ message: "First item removed", action: { label: "Undo", onClick: undoFirst } }),
  );
  const second = store.dispatch(
    showSnackbar({
      message: "Second item removed",
      action: { label: "Undo", onClick: undoSecond },
    }),
  );
  const remaining = store.dispatch(showSnackbar("Still queued"));

  store.dispatch(snackbarActioned(second));
  expect(undoFirst).not.toHaveBeenCalled();
  expect(undoSecond).toHaveBeenCalledOnce();
  expect(selectSnackbars(store.getState())).toMatchObject([{ id: first }, { id: remaining }]);

  store.dispatch(snackbarActioned(first));
  store.dispatch(snackbarActioned(first));
  expect(undoFirst).toHaveBeenCalledOnce();
  expect(undoSecond).toHaveBeenCalledOnce();
  expect(selectSnackbars(store.getState())).toMatchObject([{ id: remaining }]);
});

test("dismissing and replaying an action preserves its neighbours and their callbacks", () => {
  const store = makeStore();
  const discarded = vi.fn<() => void>();
  const retained = vi.fn<() => void>();
  store.dispatch(showSnackbar("First update"));
  const dismissed = store.dispatch(
    showSnackbar({ message: "Removed item", action: { label: "Undo", onClick: discarded } }),
  );
  const remaining = store.dispatch(
    showSnackbar({ message: "Another removed item", action: { label: "Undo", onClick: retained } }),
  );
  const before = selectSnackbars(store.getState());

  store.dispatch(snackbarDismissed(dismissed));
  expect(selectSnackbars(store.getState())).toEqual([before[0], before[2]]);
  store.dispatch(snackbarActioned(dismissed));
  expect(selectSnackbars(store.getState())).toEqual([before[0], before[2]]);
  expect(discarded).not.toHaveBeenCalled();
  expect(retained).not.toHaveBeenCalled();

  store.dispatch(snackbarActioned(remaining));
  expect(retained).toHaveBeenCalledOnce();
  expect(selectSnackbars(store.getState())).toEqual([before[0]]);
});

test("repeated clears discard all old callbacks without affecting later additions", () => {
  const store = makeStore();
  const firstCallback = vi.fn<() => void>();
  const secondCallback = vi.fn<() => void>();
  const newCallback = vi.fn<() => void>();
  const first = store.dispatch(
    showSnackbar({
      message: "First removed item",
      action: { label: "Undo", onClick: firstCallback },
    }),
  );
  const second = store.dispatch(
    showSnackbar({
      message: "Second removed item",
      action: { label: "Undo", onClick: secondCallback },
    }),
  );

  store.dispatch(snackbarsCleared());
  store.dispatch(snackbarsCleared());
  expect(selectSnackbars(store.getState())).toEqual([]);
  const added = store.dispatch(
    showSnackbar({ message: "New removed item", action: { label: "Undo", onClick: newCallback } }),
  );
  store.dispatch(snackbarActioned(first));
  store.dispatch(snackbarActioned(second));
  expect(firstCallback).not.toHaveBeenCalled();
  expect(secondCallback).not.toHaveBeenCalled();
  expect(newCallback).not.toHaveBeenCalled();
  expect(selectSnackbars(store.getState())).toMatchObject([{ id: added }]);

  store.dispatch(snackbarActioned(added));
  expect(newCallback).toHaveBeenCalledOnce();
  expect(selectSnackbars(store.getState())).toEqual([]);
});

test.each([4000, 4500.5, 10_000])(
  "retains an explicit %s ms duration and requested dismiss button, including for actions",
  (duration) => {
    const store = makeStore();
    store.dispatch(showSnackbar({ message: "Saved", duration, showCloseButton: true }));
    store.dispatch(
      showSnackbar({
        message: "Item removed",
        duration,
        showCloseButton: true,
        action: { label: "Undo", onClick: () => {} },
      }),
    );

    expect(selectSnackbars(store.getState())).toMatchObject([
      { duration, showCloseButton: true },
      { duration, showCloseButton: true },
    ]);
  },
);

test("explicitly persistent messages stay dismissible even when a caller hides the close button", () => {
  const store = makeStore();
  store.dispatch(
    showSnackbar({ message: "Review needed", duration: null, showCloseButton: false }),
  );

  expect(selectSnackbars(store.getState())).toMatchObject([
    { duration: null, showCloseButton: true },
  ]);
});

test.each(["", " \t\n "])(
  "rejects blank messages and action labels (%j) without changing the queue",
  (blank) => {
    const store = makeStore();
    const undo = vi.fn<() => void>();
    const existing = store.dispatch(
      showSnackbar({ message: "Already queued", action: { label: "Undo", onClick: undo } }),
    );
    const before = selectSnackbars(store.getState());

    expect(() => store.dispatch(showSnackbar(blank))).toThrow(TypeError);
    expect(selectSnackbars(store.getState())).toEqual(before);
    expect(() => store.dispatch(showSnackbar({ message: blank }))).toThrow(TypeError);
    expect(selectSnackbars(store.getState())).toEqual(before);
    expect(() =>
      store.dispatch(
        showSnackbar({ message: "Rejected", action: { label: blank, onClick: () => {} } }),
      ),
    ).toThrow(TypeError);
    expect(selectSnackbars(store.getState())).toEqual(before);

    store.dispatch(snackbarActioned(existing));
    expect(undo).toHaveBeenCalledOnce();
  },
);

test.each([
  3999,
  10001,
  3999.9999999999995,
  10000.000000000002,
  Number.NaN,
  Number.NEGATIVE_INFINITY,
  Number.POSITIVE_INFINITY,
])("rejects invalid duration %s without disturbing a queued action", (duration) => {
  const store = makeStore();
  const undo = vi.fn<() => void>();
  const existing = store.dispatch(
    showSnackbar({ message: "Already queued", action: { label: "Undo", onClick: undo } }),
  );
  const before = selectSnackbars(store.getState());

  expect(() => store.dispatch(showSnackbar({ message: "Rejected", duration }))).toThrow(RangeError);
  expect(selectSnackbars(store.getState())).toEqual(before);
  store.dispatch(snackbarActioned(existing));
  expect(undo).toHaveBeenCalledOnce();
});
