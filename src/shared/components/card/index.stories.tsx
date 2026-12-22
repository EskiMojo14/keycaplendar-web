import { expect, fn } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import { WillEmphasize } from "#/shared/components/will-emphasize";
import preview from "#storybook/preview";

import { Card, CardAction, CardPrimary, ExternalLinkCardAction, InternalLinkCardAction } from ".";

import "./stories.css";

const variants = ["elevated", "filled", "outlined"] as const;

function Landscape() {
  return (
    <svg className="card-story-media" viewBox="0 0 640 360" aria-hidden="true" focusable="false">
      <path fill="var(--md-sys-color-primary-container)" d="M0 0H640V360H0Z" />
      <circle fill="var(--md-sys-color-tertiary)" cx="475" cy="96" r="44" />
      <path fill="var(--md-sys-color-primary)" d="M0 290 210 80 490 360H0Z" />
      <path fill="var(--md-sys-color-secondary)" d="M160 360 420 150 640 310V360Z" />
    </svg>
  );
}

const meta = preview.meta({
  title: "Components/Card",
  component: Card,
  args: {
    variant: "filled",
    dragged: false,
    children: (
      <>
        <h2>Weekend plans</h2>
        <p>Content and actions about a single subject, with room for the details that matter.</p>
      </>
    ),
  },
  argTypes: {
    variant: { control: "select", options: variants },
    dragged: { control: "boolean" },
    children: { control: false },
  },
  parameters: {
    docs: {
      description: {
        component:
          "MD3 elevated, filled, and outlined cards. Cards are non-interactive articles by default. Use one CardAction in the heading for a whole-card action, or wrap the primary content in CardPrimary to limit its hit area and feedback when the card also has independent actions. Keep those actions outside CardPrimary. The dragged prop is visual only, not drag-and-drop behaviour.",
      },
    },
  },
  render: (args) => (
    <div className="card-story-single">
      <Card {...args} />
    </div>
  ),
});

export const Filled = meta.story({});

export const Elevated = meta.story({ args: { variant: "elevated" } });

export const Outlined = meta.story({ args: { variant: "outlined" } });

export const Variants = meta.story({
  argTypes: {
    variant: { table: { disable: true } },
    children: { table: { disable: true } },
  },
  render: ({ dragged }) => (
    <div className="card-story-grid">
      {variants.map((variant) => {
        const title = variant.charAt(0).toUpperCase() + variant.slice(1);
        return (
          <Card key={variant} variant={variant} dragged={dragged}>
            <h2>{title} card</h2>
            <p>Content and actions about a single subject.</p>
          </Card>
        );
      })}
    </div>
  ),
});

export const WithMedia = meta.story({
  argTypes: { children: { table: { disable: true } } },
  render: (args) => (
    <div className="card-story-single">
      <Card {...args}>
        <Landscape />
        <h2>A little room to explore</h2>
        <p>Media stays in source order and clips to the card's squircle corners.</p>
        <footer>
          <Button color="filled" onClick={fn()}>
            Learn more
          </Button>
          <Button color="tonal" onClick={fn()}>
            Save plan
          </Button>
        </footer>
      </Card>
    </div>
  ),
});

export const Actionable = meta.story({
  argTypes: { children: { table: { disable: true } } },
  render: (args) => (
    <div className="card-story-single">
      <Card {...args}>
        <h2>
          <CardAction onClick={fn()}>Open weekend plan</CardAction>
        </h2>
        <p>The heading names the action. Its hit area covers the entire card.</p>
      </Card>
    </div>
  ),
});

export const SeparateActions = meta.story({
  argTypes: { children: { table: { disable: true } } },
  render: (args) => (
    <div className="card-story-single">
      <Card {...args}>
        <CardPrimary>
          <Landscape />
          <h2>
            <CardAction onClick={fn()}>Open weekend plan</CardAction>
          </h2>
          <p>Explore the plan without activating its separate actions.</p>
        </CardPrimary>
        <footer>
          <Button color="tonal" onClick={fn()}>
            Save plan
          </Button>
          <Button color="filled" onClick={fn()}>
            Edit plan
          </Button>
        </footer>
      </Card>
    </div>
  ),
});

export const Links = meta.story({
  argTypes: { children: { table: { disable: true } } },
  render: (args) => (
    <div className="card-story-grid">
      <Card {...args}>
        <Landscape />
        <h2>
          <ExternalLinkCardAction
            href="https://m3.material.io/components/cards/overview"
            target="_blank"
            rel="noreferrer"
            aria-label="Material Design cards (opens in a new tab)"
          >
            Material Design cards
          </ExternalLinkCardAction>
        </h2>
        <p>A native external link with normal browser navigation and context menus.</p>
      </Card>
      <Card {...args}>
        <h2>
          <InternalLinkCardAction to="/{-$tab}">Open calendar</InternalLinkCardAction>
        </h2>
        <p>A typed internal link using the existing TanStack Router integration.</p>
      </Card>
    </div>
  ),
});

const reviewCards = [
  { id: "gmk-olivia", name: "GMK Olivia", issue: "The launch date could not be read." },
  { id: "kat-lich", name: "KAT Lich", issue: "A price list was left in the note." },
  { id: "sa-mizu", name: "SA Mizu", issue: "The thumbnail could not be copied." },
];

export const Current = meta.story({
  argTypes: { children: { table: { disable: true } } },
  render: (args) => (
    <div className="card-story-single card-story-stack">
      {reviewCards.map(({ id, name, issue }) => (
        <Card {...args} key={id}>
          <h2>
            <ExternalLinkCardAction
              href={`#${id}`}
              aria-current={id === "kat-lich" ? "page" : undefined}
            >
              <WillEmphasize>{name}</WillEmphasize>
            </ExternalLinkCardAction>
          </h2>
          <p>{issue}</p>
        </Card>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "KAT Lich" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(canvas.getByRole("link", { name: "GMK Olivia" })).not.toHaveAttribute(
      "aria-current",
    );
  },
});

export const Disabled = meta.story({
  parameters: { controls: { disable: true } },
  render: () => (
    <div className="card-story-grid">
      {variants.map((variant) => (
        <Card key={variant} variant={variant}>
          <h2>
            <CardAction disabled>Unavailable {variant} card</CardAction>
          </h2>
          <p>Disabled actions do not activate or ripple. Elevated cards retain level 1.</p>
        </Card>
      ))}
    </div>
  ),
});

export const Dragged = Actionable.extend({ args: { dragged: true } });
