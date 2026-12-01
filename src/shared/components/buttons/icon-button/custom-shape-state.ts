import type { RoundedPolygon } from "@kyralabs/m3e-shapes";

import type { useLocalSlice } from "#/shared/hooks/use-local-slice";

interface ShapeTransition {
  id: number;
  from: RoundedPolygon;
  to: RoundedPolygon;
  destination: 0 | 1;
}

export interface ShapeState {
  pointerId: number | null;
  key: string | null;
  target: RoundedPolygon | undefined;
  settled: RoundedPolygon | undefined;
  transition: ShapeTransition | undefined;
  version: number;
}

interface FinishedTransition {
  id: number;
  destination: 0 | 1;
}

export function initialShapeState(target: RoundedPolygon | undefined): ShapeState {
  return { pointerId: null, key: null, target, settled: target, transition: undefined, version: 0 };
}

function transitionToTarget(state: ShapeState) {
  if (!state.settled || !state.target || state.settled === state.target) return;
  state.version += 1;
  state.transition = {
    id: state.version,
    from: state.settled,
    to: state.target,
    destination: 1,
  };
}

export const shapeReducers = {
  pointerPressed(state: ShapeState, action: useLocalSlice.PayloadAction<number>) {
    state.pointerId = action.payload;
  },
  pointerReleased(state: ShapeState, action: useLocalSlice.PayloadAction<number>) {
    if (state.pointerId === action.payload) state.pointerId = null;
  },
  keyPressed(state: ShapeState, action: useLocalSlice.PayloadAction<string>) {
    state.key = action.payload;
  },
  keyReleased(state: ShapeState, action: useLocalSlice.PayloadAction<string>) {
    if (state.key === action.payload) state.key = null;
  },
  cancelled(state: ShapeState) {
    state.pointerId = null;
    state.key = null;
  },
  targetChanged(
    state: ShapeState,
    action: useLocalSlice.PayloadAction<RoundedPolygon | undefined>,
  ) {
    state.target = action.payload;
    if (!state.target || !state.settled) {
      state.settled = state.target;
      state.transition = undefined;
      return;
    }

    if (state.transition) {
      if (state.target === state.transition.from) state.transition.destination = 0;
      else if (state.target === state.transition.to) state.transition.destination = 1;
      return;
    }
    transitionToTarget(state);
  },
  transitionFinished(state: ShapeState, action: useLocalSlice.PayloadAction<FinishedTransition>) {
    const transition = state.transition;
    if (
      !transition ||
      transition.id !== action.payload.id ||
      transition.destination !== action.payload.destination
    )
      return;
    state.settled = transition.destination === 0 ? transition.from : transition.to;
    state.transition = undefined;
    transitionToTarget(state);
  },
  motionReduced(state: ShapeState) {
    state.settled = state.target;
    state.transition = undefined;
  },
};
