import { useState } from "react";
import type { MouseEventHandler } from "react";
import { expect, userEvent } from "storybook/test";

import preview from "../../../../.storybook/preview";
import { useRipple } from "./index";

import "./index.stories.css";

interface RippleButtonProps {
  children: string;
  disabled?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
}

function RippleButton({ children, disabled = false, onClick }: RippleButtonProps) {
  const { handlers, ripple } = useRipple<HTMLButtonElement>({ disabled });

  return (
    <button
      {...handlers}
      className="ripple-demo-button"
      type="button"
      disabled={disabled}
      onClick={onClick}
    >
      {ripple}
      {children}
    </button>
  );
}

function RippleDemo() {
  const [activations, setActivations] = useState(0);

  return (
    <main className="ripple-demo">
      <h1>Ripple feedback</h1>
      <p>Press and hold the enabled button, or activate it with the keyboard.</p>
      <div className="ripple-demo-actions">
        <RippleButton onClick={() => setActivations((count) => count + 1)}>Activate</RippleButton>
        <RippleButton disabled>Unavailable</RippleButton>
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
