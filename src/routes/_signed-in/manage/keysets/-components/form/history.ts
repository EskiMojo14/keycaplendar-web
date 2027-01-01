import * as f from "@formisch/react";
import type { PayloadAction } from "@reduxjs/toolkit";
import { HistoryStack } from "async-history-stack";
import { useLayoutEffect, useRef, useState } from "react";
import { useLocalSlice } from "use-local-slice";
import type * as v from "valibot";

import type { keysetFormSchema } from "#/routes/_signed-in/manage/keysets/-constants";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import * as copy from "./copy";

type KeysetFormStore = f.FormStore<typeof keysetFormSchema>;

interface FieldValue<T> {
  readonly input: T;
  readonly onChange: (input: T) => void;
}

interface HistoryField {
  value: unknown;
  restore: () => void;
}

type Snapshot = Record<string, HistoryField> & {
  [K in keyof v.InferInput<typeof keysetFormSchema>]-?: HistoryField;
};

function snapshotField<T>(field: FieldValue<T>, reset?: () => void): HistoryField {
  const value = field.input;
  return {
    value,
    restore: () => {
      reset?.();
      field.onChange(value);
    },
  };
}

/**
 * Restores the images so that each row ID stays with its image, as rows slide to follow their IDs.
 * Setting the whole array instead would put the images into whichever IDs are already there.
 */
function snapshotSupplementalImages(form: KeysetFormStore, reset: () => void): HistoryField {
  const path = ["supplemental_images"] as const;
  const array = f.useFieldArray(form, { path });
  const value = f.useField(form, { path }).input;
  const ids = array.items;
  return {
    value,
    restore: () => {
      // Brings back the initial IDs, including those of images removed since.
      reset();
      for (let at = array.items.length - 1; at >= 0; at--) {
        const id = array.items[at];
        if (id !== undefined && !ids.includes(id)) f.remove(form, { path, at });
      }
      for (const [index, id] of ids.entries()) {
        const input = value?.[index];
        const from = array.items.indexOf(id);
        // Images added since the form opened get a new ID, as Formisch can't restore theirs.
        if (from === -1) f.insert(form, { path, at: index, initialInput: input });
        else f.move(form, { path, from, to: index });
        if (input !== undefined && f.getInput(form, { path: [...path, index] }) !== input) {
          f.setInput(form, { path: [...path, index], input });
        }
      }
    },
  };
}

function equalInput(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, index) => equalInput(item, b[index]));
  }
  if (
    a === null ||
    b === null ||
    typeof a !== "object" ||
    typeof b !== "object" ||
    Object.getPrototypeOf(a) !== Object.prototype ||
    Object.getPrototypeOf(b) !== Object.prototype
  )
    return false;
  const aEntries = Object.entries(a);
  const bEntries = Object.entries(b);
  return (
    aEntries.length === bEntries.length &&
    aEntries.every(([key, value]) => {
      const other = bEntries.find(([otherKey]) => key === otherKey);
      return other !== undefined && equalInput(value, other[1]);
    })
  );
}

function useSnapshot(form: KeysetFormStore): Snapshot {
  const resetArray = (
    path: ["designers" | "supplemental_images" | "keyset_colors" | "listings" | "kit_prices"],
  ) => f.reset(form, { path, keepTouched: true, keepEdited: true, keepErrors: true });

  return {
    profile: snapshotField(f.useField(form, { path: ["profile"] })),
    colorway: snapshotField(f.useField(form, { path: ["colorway"] })),
    revision: snapshotField(f.useField(form, { path: ["revision"] })),
    manufacturer: snapshotField(f.useField(form, { path: ["manufacturer"] })),
    material: snapshotField(f.useField(form, { path: ["material"] })),
    sculpt: snapshotField(f.useField(form, { path: ["sculpt"] })),
    designers: snapshotField(f.useField(form, { path: ["designers"] }), () =>
      resetArray(["designers"]),
    ),
    ic_date: snapshotField(f.useField(form, { path: ["ic_date"] })),
    details: snapshotField(f.useField(form, { path: ["details"] })),
    thumbnail: snapshotField(f.useField(form, { path: ["thumbnail"] })),
    seed_color: snapshotField(f.useField(form, { path: ["seed_color"] })),
    supplemental_images: snapshotSupplementalImages(form, () =>
      resetArray(["supplemental_images"]),
    ),
    keyset_colors: snapshotField(f.useField(form, { path: ["keyset_colors"] }), () =>
      resetArray(["keyset_colors"]),
    ),
    listings: snapshotField(f.useField(form, { path: ["listings"] }), () =>
      resetArray(["listings"]),
    ),
    kit_prices: snapshotField(f.useField(form, { path: ["kit_prices"] }), () =>
      resetArray(["kit_prices"]),
    ),
    sales_graph: snapshotField(f.useField(form, { path: ["sales_graph"] })),
    sales_graph_third_party: snapshotField(f.useField(form, { path: ["sales_graph_third_party"] })),
    status_override: snapshotField(f.useField(form, { path: ["status_override"] })),
    gb_launch: snapshotField(f.useField(form, { path: ["gb_launch"] })),
    gb_launch_precision: snapshotField(f.useField(form, { path: ["gb_launch_precision"] })),
    gb_end: snapshotField(f.useField(form, { path: ["gb_end"] })),
    eta: snapshotField(f.useField(form, { path: ["eta"] })),
    eta_precision: snapshotField(f.useField(form, { path: ["eta_precision"] })),
    original_eta: snapshotField(f.useField(form, { path: ["original_eta"] })),
    original_eta_precision: snapshotField(f.useField(form, { path: ["original_eta_precision"] })),
    shipped: snapshotField(f.useField(form, { path: ["shipped"] })),
    ship_date: snapshotField(f.useField(form, { path: ["ship_date"] })),
    ship_date_precision: snapshotField(f.useField(form, { path: ["ship_date_precision"] })),
    notes: snapshotField(f.useField(form, { path: ["notes"] })),
  };
}

interface PendingEdit {
  key: string;
  before: Snapshot;
  after: Snapshot;
  timer: ReturnType<typeof setTimeout>;
}

interface HistoryState {
  /** Typing waits to be recorded as one edit. Travelling applies an undo or redo. */
  phase: "idle" | "typing" | "travelling";
  /** Whether recorded edits can be undone or redone, whatever the phase. */
  canUndo: boolean;
  canRedo: boolean;
}

interface HistoryProgress {
  typing: boolean;
  canUndo: boolean;
  canRedo: boolean;
}

const initialHistoryState: HistoryState = { phase: "idle", canUndo: false, canRedo: false };

const historyReducers = {
  progressed(state: HistoryState, { payload }: PayloadAction<HistoryProgress>) {
    state.canUndo = payload.canUndo;
    state.canRedo = payload.canRedo;
    // Only finishing the travel itself ends it, so edits recorded meanwhile don't.
    if (state.phase !== "travelling") state.phase = payload.typing ? "typing" : "idle";
  },
  travelStarted(state: HistoryState) {
    state.phase = "travelling";
  },
  travelFinished(state: HistoryState) {
    state.phase = "idle";
  },
};

export function useKeysetHistory(form: KeysetFormStore) {
  const dispatch = useAppDispatch();
  const [{ phase, canUndo, canRedo }, actions] = useLocalSlice({
    initialState: initialHistoryState,
    reducers: historyReducers,
  });
  const [stack] = useState(() => new HistoryStack({ limit: 100 }));
  const snapshot = useSnapshot(form);
  const previous = useRef(snapshot);
  const pending = useRef<PendingEdit | null>(null);
  const queue = useRef(Promise.resolve());

  function update() {
    actions.progressed({
      typing: pending.current !== null,
      canUndo: stack.canUndo(),
      canRedo: stack.canRedo(),
    });
  }

  function reportFailure(error: unknown) {
    console.error("Could not update keyset history", error);
    stack.clear();
    dispatch(showSnackbar({ message: copy.historyError, showCloseButton: true, sound: "error" }));
    update();
  }

  function enqueue(action: () => Promise<unknown>) {
    queue.current = queue.current.then(action).then(update, reportFailure);
  }

  function record(before: Snapshot, after: Snapshot) {
    const changed = Object.keys(after).filter(
      (key) => !equalInput(before[key]?.value, after[key]?.value),
    );
    if (changed.length === 0) return;
    const restore = (target: Snapshot) => {
      previous.current = target;
      for (const key of changed) target[key]?.restore();
    };
    let first = true;
    enqueue(() =>
      stack.push(() => {
        if (first) first = false;
        else restore(after);
        return () => restore(before);
      }),
    );
  }

  function flush() {
    const edit = pending.current;
    if (!edit) return;
    clearTimeout(edit.timer);
    pending.current = null;
    record(edit.before, edit.after);
    update();
  }

  useLayoutEffect(() => {
    const before = previous.current;
    previous.current = snapshot;
    const changed = Object.keys(snapshot).filter(
      (key) => !equalInput(before[key]?.value, snapshot[key]?.value),
    );
    if (changed.length === 0) return;
    const active = document.activeElement;
    const key = changed.length === 1 ? changed[0] : undefined;
    const typing =
      key &&
      (active instanceof HTMLTextAreaElement ||
        (active instanceof HTMLInputElement && ["text", "url"].includes(active.type))) &&
      active.name === JSON.stringify([key]);
    if (!typing) {
      flush();
      record(before, snapshot);
      update();
      return;
    }
    if (pending.current && pending.current.key !== key) flush();
    const edit = pending.current;
    if (edit) clearTimeout(edit.timer);
    pending.current = {
      key,
      before: edit?.before ?? before,
      after: snapshot,
      timer: setTimeout(flush, 600),
    };
    update();
  });

  useLayoutEffect(
    () => () => {
      if (pending.current) clearTimeout(pending.current.timer);
      stack.clear(true);
    },
    [stack],
  );

  function travel(direction: "undo" | "redo") {
    flush();
    actions.travelStarted();
    enqueue(async () => {
      try {
        await stack[direction]();
      } finally {
        actions.travelFinished();
      }
    });
  }

  return {
    canUndo: phase === "typing" || (phase === "idle" && canUndo),
    canRedo: phase === "idle" && canRedo,
    undo: () => travel("undo"),
    redo: () => travel("redo"),
  };
}
