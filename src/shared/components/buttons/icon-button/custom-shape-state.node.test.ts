import { materialShape } from "@kyralabs/m3e-shapes";
import { produce } from "immer";
import { expect, test } from "vite-plus/test";

import { initialShapeState, shapeReducers } from "./custom-shape-state";

const flower = materialShape("Flower");
const sunny = materialShape("Sunny");
const verySunny = materialShape("VerySunny");

test("pointer and keyboard presses release independently", () => {
  let state = initialShapeState(flower);
  state = produce(state, (draft) => {
    shapeReducers.pointerPressed(draft, { type: "pointerPressed", payload: 4 });
    shapeReducers.keyPressed(draft, { type: "keyPressed", payload: " " });
    shapeReducers.pointerReleased(draft, { type: "pointerReleased", payload: 3 });
  });
  expect(state.pointerId).toBe(4);
  expect(state.key).toBe(" ");

  state = produce(state, (draft) => {
    shapeReducers.pointerReleased(draft, { type: "pointerReleased", payload: 4 });
  });
  expect(state.pointerId).toBeNull();
  expect(state.key).toBe(" ");

  state = produce(state, (draft) => shapeReducers.cancelled(draft));
  expect(state.key).toBeNull();
});

test("interrupted morphs reverse or finish their current pair before a third target", () => {
  let state = initialShapeState(flower);
  state = produce(state, (draft) => {
    shapeReducers.targetChanged(draft, { type: "targetChanged", payload: verySunny });
    shapeReducers.targetChanged(draft, { type: "targetChanged", payload: flower });
  });
  expect(state.transition?.destination).toBe(0);

  state = produce(state, (draft) => {
    shapeReducers.targetChanged(draft, { type: "targetChanged", payload: sunny });
    shapeReducers.transitionFinished(draft, {
      type: "transitionFinished",
      payload: { id: 1, destination: 1 },
    });
  });
  expect(state.transition?.id).toBe(1);
  expect(state.transition?.destination).toBe(0);

  state = produce(state, (draft) => {
    shapeReducers.transitionFinished(draft, {
      type: "transitionFinished",
      payload: { id: 1, destination: 0 },
    });
  });
  expect(state.transition?.from).toBe(flower);
  expect(state.transition?.to).toBe(sunny);
  expect(state.transition?.id).toBe(2);

  state = produce(state, (draft) => shapeReducers.motionReduced(draft));
  expect(state.settled).toBe(sunny);
  expect(state.transition).toBeUndefined();
});
