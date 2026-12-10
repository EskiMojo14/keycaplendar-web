import { useRef, useState } from "react";
import { expect } from "storybook/test";

import { Avatar } from "#/shared/components/avatar";
import { Button } from "#/shared/components/buttons/button";
import preview from "#storybook/preview";

import { ExternalLinkInputChip, InputChip, InternalLinkInputChip } from ".";
import type { InputChipProps } from ".";

import "./stories.css";

type InputDemoProps = Pick<InputChipProps, "disabled">;

function ExpressiveInputDemo() {
  const [selected, setSelected] = useState<Array<string>>([]);
  const toggleSelected = (label: string) => {
    setSelected((current) =>
      current.includes(label) ? current.filter((item) => item !== label) : [...current, label],
    );
  };

  return (
    <div className="chip-story-set">
      <InputChip
        selected={selected.includes("Entered value")}
        onClick={() => toggleSelected("Entered value")}
      >
        Entered value
      </InputChip>
      <InputChip
        selected={selected.includes("Alex")}
        avatar={<Avatar name="Alex" size="small" />}
        onClick={() => toggleSelected("Alex")}
      >
        Alex
      </InputChip>
    </div>
  );
}

function InputDemo({ disabled }: InputDemoProps) {
  const [names, setNames] = useState(["Alex", "Sam", "Taylor"]);
  const [selected, setSelected] = useState<string>();
  const resetRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="chip-story-demo">
      <fieldset className="chip-story-set chip-story-set--removable" aria-label="Recipients">
        {names.map((name) => (
          <InputChip
            key={name}
            disabled={disabled}
            selected={selected === name}
            onClick={() => setSelected(selected === name ? undefined : name)}
            avatar={<Avatar name={name} size="small" />}
            tooltip={`${name} is invited to this event`}
            onRemove={() => {
              setNames(names.filter((item) => item !== name));
              if (names.length === 1) resetRef.current?.focus();
            }}
            removeLabel={`Remove ${name}`}
          >
            {name}
          </InputChip>
        ))}
      </fieldset>
      <Button ref={resetRef} color="text" onClick={() => setNames(["Alex", "Sam", "Taylor"])}>
        Reset recipients
      </Button>
    </div>
  );
}

type LongLabelDemoProps = Pick<InputChipProps, "children" | "disabled">;

function LongLabelDemo({ children, disabled }: LongLabelDemoProps) {
  const [visible, setVisible] = useState(true);
  const resetRef = useRef<HTMLButtonElement>(null);

  return (
    <div className="chip-story-demo chip-story-long-label">
      {visible && (
        <InputChip
          disabled={disabled}
          tooltip={typeof children === "string" ? children : undefined}
          onRemove={() => {
            setVisible(false);
            resetRef.current?.focus();
          }}
          removeLabel="Remove long label"
        >
          {children}
        </InputChip>
      )}
      <Button ref={resetRef} color="text" onClick={() => setVisible(true)}>
        Reset chip
      </Button>
    </div>
  );
}

const meta = preview.meta({
  title: "Components/Chip/Input",
  component: InputChip,
  args: { children: "Alex" },
  argTypes: {
    disabled: { control: "boolean" },
    selected: { control: "boolean" },
    icon: { control: false },
    avatar: { control: false },
    onRemove: { control: false },
    removeLabel: { control: "text" },
  },
  parameters: {
    layout: "centered",
    controls: { include: ["children", "disabled", "selected", "icon", "avatar"] },
    docs: {
      description: {
        component:
          "MD3 Expressive input chips use 12px corners when unselected and fully rounded corners when selected. People chips with avatars are fully rounded in either state. Input chips represent entered values such as recipients and support an icon or 24px avatar, controlled selection, and optional removal, but not elevation or a trailing menu indicator. The named close button is a sibling of the primary action, never nested inside it. Delete/Backspace requests removal; callers own the collection and provide fallback focus after removing the final chip.",
      },
    },
  },
});

export const Playground = meta.story({});

export const Expressive = meta.story({
  parameters: { controls: { disable: true } },
  render: () => <ExpressiveInputDemo />,
  play: async ({ canvas, userEvent: storyUserEvent }) => {
    const value = canvas.getByRole("button", { name: "Entered value" });
    await storyUserEvent.click(value);
    await expect(value).toHaveAttribute("aria-pressed", "true");
    const person = canvas.getByRole("button", { name: "Alex" });
    await storyUserEvent.click(person);
    await expect(person).toHaveAttribute("aria-pressed", "true");
  },
});

export const Inputs = meta.story({
  parameters: { controls: { include: ["disabled"] } },
  render: ({ disabled }) => <InputDemo disabled={disabled} />,
});

export const Links = meta.story({
  parameters: { controls: { include: ["disabled"] } },
  render: ({ disabled }) => (
    <div className="chip-story-set">
      <ExternalLinkInputChip
        href="#contact"
        disabled={disabled}
        avatar={<Avatar name="Alex" size="small" />}
      >
        Contact details
      </ExternalLinkInputChip>
      <InternalLinkInputChip to="/{-$tab}" hash="contact" disabled={disabled}>
        Alex
      </InternalLinkInputChip>
    </div>
  ),
});

export const Disabled = meta.story({
  parameters: { controls: { disable: true } },
  render: () => (
    <div className="chip-story-set chip-story-set--removable">
      <InputChip disabled selected>
        Unavailable recipient
      </InputChip>
      <InputChip
        aria-disabled
        onRemove={() => {}}
        removeLabel="Remove unavailable recipient"
        tooltip="This recipient is required"
      >
        Required recipient
      </InputChip>
    </div>
  ),
});

export const LongLabel = meta.story({
  args: {
    children: "A long chip label that truncates instead of pushing its remove action offscreen",
  },
  parameters: { controls: { include: ["children", "disabled"] } },
  render: ({ children, disabled }) => <LongLabelDemo disabled={disabled}>{children}</LongLabelDemo>,
});
