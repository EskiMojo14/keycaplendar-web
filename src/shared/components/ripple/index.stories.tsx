import { useState } from "react";

import { Button } from "#/shared/components/buttons/button";
import preview from "#storybook/preview";

import "./index.stories.css";

function RippleDemo() {
  const [activations, setActivations] = useState(0);

  return (
    <main className="ripple-demo">
      <h1>Ripple feedback</h1>
      <p>Press and hold the enabled button, or activate it with the keyboard.</p>
      <div className="ripple-demo-actions">
        <Button onClick={() => setActivations((count) => count + 1)}>Activate</Button>
        <Button disabled>Unavailable</Button>
      </div>
      <p>
        Activations: <output aria-label="Activation count">{activations}</output>
      </p>
    </main>
  );
}

const meta = preview.meta({
  title: "Components/Ripple",
  component: RippleDemo,
  parameters: { layout: "centered" },
});

export const Feedback = meta.story({});
