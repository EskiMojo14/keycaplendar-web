import { useState } from "react";
import type { CSSProperties } from "react";
import { expect, userEvent } from "storybook/test";

import preview from "../../../.storybook/preview";

import "./state.stories.css";

const states = [
  { name: "Hover", token: "hover", opacity: "8%" },
  { name: "Focus", token: "focus", opacity: "10%" },
  { name: "Pressed", token: "pressed", opacity: "10%" },
  { name: "Dragged", token: "dragged", opacity: "16%" },
] as const;

function StateLayers() {
  const [selected, setSelected] = useState(false);

  return (
    <main className="state-sheet">
      <h1 className="state-heading">States</h1>
      <p>These static samples show the state layers; they are not interactive controls.</p>
      <div className="state-grid">
        {states.map((state) => {
          const style: CSSProperties = {
            "--state-layer-opacity": `var(--md-sys-state-${state.token}-state-layer-opacity)`,
          };

          return (
            <section className="state-card" key={state.token}>
              <h2>{state.name}</h2>
              <div className="state-sample" style={style}>
                <span>Example</span>
              </div>
              <p>{state.opacity} layer opacity</p>
              <code>{`--md-sys-state-${state.token}-state-layer-opacity`}</code>
            </section>
          );
        })}
      </div>
      <section className="state-interaction">
        <h2>Try an interaction</h2>
        <p>Hover, focus, or press the button. Selection remains after the press ends.</p>
        <div className="state-actions">
          <button
            className="state-button"
            type="button"
            aria-pressed={selected}
            onClick={() => setSelected(!selected)}
          >
            <span>Select item</span>
          </button>
          <button className="state-button" type="button" disabled>
            <span>Unavailable</span>
          </button>
        </div>
        <p>{selected ? "Selected" : "Not selected"}</p>
      </section>
    </main>
  );
}

const meta = preview.meta({
  title: "Foundations/State",
  component: StateLayers,
  parameters: { layout: "fullscreen" },
});

export const Layers = meta.story({});

export const InteractionTest = Layers.extend({
  tags: ["!dev"],
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Select item" });
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await expect(canvas.getByRole("button", { name: "Unavailable" })).toBeDisabled();
    await userEvent.click(button);
    await expect(button).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByText("Selected", { exact: true })).toBeVisible();
    await userEvent.click(button);
    await expect(button).toHaveAttribute("aria-pressed", "false");
    await expect(canvas.getByText("Not selected", { exact: true })).toBeVisible();
  },
});
