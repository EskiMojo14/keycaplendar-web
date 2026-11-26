import { useId, useState } from "react";
import type { CSSProperties } from "react";
import { expect, userEvent } from "storybook/test";

import preview from "../../../.storybook/preview";

import "./motion.stories.css";

const speeds = ["fast", "default", "slow"] as const;

function MotionTokens() {
  const [scheme, setScheme] = useState<"expressive" | "standard">("expressive");
  const [moved, setMoved] = useState(false);
  const id = useId();

  return (
    <main className="motion-sheet" data-motion={scheme}>
      <h1 className="motion-heading">Motion</h1>
      <p>Compare spatial movement and effects at each speed. Motion starts only when requested.</p>
      <fieldset className="motion-schemes">
        <legend>Motion scheme</legend>
        {(["expressive", "standard"] as const).map((option) => (
          <label key={option}>
            <input
              type="radio"
              name={id}
              value={option}
              checked={scheme === option}
              onChange={() => setScheme(option)}
            />
            {option === "expressive" ? "Expressive" : "Standard"}
          </label>
        ))}
      </fieldset>
      <button className="motion-button" type="button" onClick={() => setMoved(!moved)}>
        {moved ? "Reset samples" : "Move samples"}
      </button>
      <p className="motion-preference">
        Reduced motion removes spatial animation; effects may still fade.
      </p>
      <div className="motion-grid">
        {speeds.map((speed) => {
          const style: CSSProperties = {
            "--demo-spatial": `var(--md-sys-motion-spring-${speed}-spatial)`,
            "--demo-spatial-duration": `var(--md-sys-motion-spring-${speed}-spatial-duration)`,
            "--demo-effects": `var(--md-sys-motion-spring-${speed}-effects)`,
            "--demo-effects-duration": `var(--md-sys-motion-spring-${speed}-effects-duration)`,
          };

          return (
            <section
              className="motion-card"
              key={speed}
              style={style}
              data-moved={moved}
              aria-labelledby={`${id}-${speed}`}
            >
              <h2 id={`${id}-${speed}`}>{speed}</h2>
              <p>Spatial</p>
              <div className="motion-track" aria-hidden="true">
                <div className="motion-spatial" />
              </div>
              <code>{`--md-sys-motion-spring-${speed}-spatial`}</code>
              <p>Effects</p>
              <div className="motion-track" aria-hidden="true">
                <div className="motion-effects" />
              </div>
              <code>{`--md-sys-motion-spring-${speed}-effects`}</code>
            </section>
          );
        })}
      </div>
    </main>
  );
}

const meta = preview.meta({
  title: "Foundations/Motion",
  component: MotionTokens,
  parameters: { layout: "fullscreen" },
});

export const Tokens = meta.story({});

export const InteractionTest = Tokens.extend({
  tags: ["!dev"],
  play: async ({ canvas }) => {
    const expressive = canvas.getByRole("radio", { name: "Expressive" });
    const standard = canvas.getByRole("radio", { name: "Standard" });
    const fast = canvas.getByRole("region", { name: "fast" });
    const spatial = fast.querySelector<HTMLElement>(".motion-spatial");
    const effects = fast.querySelector<HTMLElement>(".motion-effects");
    await expect(spatial).not.toBeNull();
    await expect(effects).not.toBeNull();
    if (!spatial || !effects) throw new Error("Motion samples are missing");

    await expect(expressive).toBeChecked();
    const expressiveCurve = getComputedStyle(spatial).getPropertyValue("--demo-spatial");
    const effectsCurve = getComputedStyle(effects).getPropertyValue("--demo-effects");
    await expect(expressiveCurve).not.toBe("");
    await expect(effectsCurve).not.toBe("");
    await expect(getComputedStyle(effects).transitionProperty).toBe("opacity");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    await expect(getComputedStyle(spatial).transitionProperty).toBe(
      reducedMotion ? "all" : "transform",
    );

    await userEvent.click(standard);
    await expect(standard).toBeChecked();
    if (!reducedMotion) {
      await expect(getComputedStyle(spatial).getPropertyValue("--demo-spatial")).not.toBe(
        expressiveCurve,
      );
    }
    await expect(getComputedStyle(effects).getPropertyValue("--demo-effects")).toBe(effectsCurve);

    await userEvent.click(canvas.getByRole("button", { name: "Move samples" }));
    await expect(fast).toHaveAttribute("data-moved", "true");
    await userEvent.click(canvas.getByRole("button", { name: "Reset samples" }));
    await expect(fast).toHaveAttribute("data-moved", "false");
    await userEvent.click(expressive);
  },
});
