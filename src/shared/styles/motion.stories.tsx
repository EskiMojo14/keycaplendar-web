import { useId, useState } from "react";
import type { CSSProperties } from "react";

import { Button } from "#/shared/components/buttons/button";
import preview from "#storybook/preview";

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
      <Button onClick={() => setMoved(!moved)}>{moved ? "Reset samples" : "Move samples"}</Button>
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
