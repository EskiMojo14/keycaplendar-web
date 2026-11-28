import { useState } from "react";
import { expect, userEvent } from "storybook/test";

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

export const InteractionTest = Feedback.extend({
  tags: ["!dev"],
  play: async ({ canvas }) => {
    const button = canvas.getByRole("button", { name: "Activate" });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.getByLabelText("Activation count")).toHaveTextContent("1");
    await userEvent.keyboard(" ");
    await expect(canvas.getByLabelText("Activation count")).toHaveTextContent("2");
    await userEvent.click(button);
    await expect(canvas.getByLabelText("Activation count")).toHaveTextContent("3");

    const disabled = canvas.getByRole("button", { name: "Unavailable" });
    await expect(disabled).toBeDisabled();
    await userEvent.click(disabled);
    await expect(canvas.getByLabelText("Activation count")).toHaveTextContent("3");
  },
});
