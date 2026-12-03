import { expect, fn, waitFor } from "storybook/test";

import preview from "#storybook/preview";

import coast from "./examples/coast.webp";
import dunes from "./examples/dunes.webp";
import forest from "./examples/forest.webp";
import lake from "./examples/lake.webp";
import waterfall from "./examples/waterfall.webp";
import { Carousel } from "./index";
import type { CarouselItem } from "./index";

import "./stories.css";

interface Destination {
  id: string;
  title: string;
  description: string;
  image: string;
  aspectRatio: number;
}

const destinations: Array<Destination> = [
  {
    id: "lake",
    title: "Alpine lake",
    description: "A little peace by the water",
    image: lake,
    aspectRatio: 4 / 3,
  },
  {
    id: "coast",
    title: "Rocky coast",
    description: "A breath of sea air",
    image: coast,
    aspectRatio: 16 / 9,
  },
  {
    id: "forest",
    title: "Forest path",
    description: "Take the scenic route",
    image: forest,
    aspectRatio: 9 / 16,
  },
  {
    id: "dunes",
    title: "Desert dunes",
    description: "Room to wander",
    image: dunes,
    aspectRatio: 1,
  },
  {
    id: "waterfall",
    title: "Hidden waterfall",
    description: "Worth the detour",
    image: waterfall,
    aspectRatio: 3 / 4,
  },
];

const items = destinations.map(({ id, title, description, image }) => ({
  id,
  label: title,
  onClick: fn(),
  content: (
    <>
      <img src={image} alt="" draggable={false} />
      <div className="carousel-story-caption" aria-hidden="true">
        <strong>{title}</strong>
        <span>{description}</span>
      </div>
    </>
  ),
}));

const mixedAspectItems: Array<CarouselItem> = items.map((item, index) => ({
  ...item,
  aspectRatio: destinations[index]?.aspectRatio,
}));

const meta = preview.meta({
  title: "Components/Carousel",
  component: Carousel,
  args: {
    label: "Places to discover",
    items,
    variant: "multi-browse",
    itemHeight: 280,
  },
  argTypes: {
    items: { table: { disable: true } },
    variant: {
      control: "select",
      options: [
        "multi-browse",
        "uncontained",
        "uncontained-multi-aspect",
        "hero",
        "centered-hero",
        "full-screen",
      ],
    },
    itemWidth: { control: { type: "number", min: 1 } },
    itemHeight: { control: { type: "number", min: 1 } },
  },
  parameters: {
    layout: "padded",
    controls: { include: ["label", "variant", "itemWidth", "itemHeight"] },
    docs: {
      description: {
        component:
          "Material 3 Expressive carousel layouts with native scrolling, keyboard navigation, spring motion and reduced-motion support. Items can be buttons, links or non-interactive content.",
      },
    },
  },
  render: (args) => (
    <div className="carousel-story">
      <Carousel {...args} />
    </div>
  ),
});

export const MultiBrowse = meta.story({
  play: async ({ canvas, userEvent }) => {
    const next = canvas.getByRole("button", { name: "Next item" });
    await waitFor(() => expect(next).toHaveAttribute("aria-disabled", "false"));
    await userEvent.click(next);
    await waitFor(() =>
      expect(canvas.getByRole("status")).toHaveTextContent("Rocky coast, 2 of 5"),
    );
  },
});

export const Uncontained = meta.story({
  args: { variant: "uncontained" },
});

export const TextReflow = meta.story({
  args: { itemWidth: 168 },
  render: (args) => (
    <div className="carousel-story carousel-story-narrow">
      <Carousel {...args} />
    </div>
  ),
});

export const MixedAspectRatios = meta.story({
  args: { variant: "uncontained-multi-aspect", items: mixedAspectItems },
});

export const Hero = meta.story({
  args: { variant: "hero" },
});

export const CentredHero = meta.story({
  args: { variant: "centered-hero" },
});

export const FullScreen = meta.story({
  args: { variant: "full-screen", itemHeight: undefined },
  parameters: { layout: "fullscreen" },
  render: (args) => <Carousel {...args} />,
});

export const DisabledItem = meta.story({
  args: {
    items: items.map((item, index) => (index === 1 ? { ...item, disabled: true } : item)),
  },
});

export const Empty = meta.story({
  args: { items: [] },
  parameters: { controls: { disable: true } },
});
