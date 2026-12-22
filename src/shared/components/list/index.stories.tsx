import { useId, useState } from "react";
import { expect, fn } from "storybook/test";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { Checkbox } from "#/shared/components/checkbox";
import { RadioButton } from "#/shared/components/radio-button";
import { Switch } from "#/shared/components/switch";
import { MdSymbol } from "#/shared/components/symbol";
import { TopAppBar } from "#/shared/components/top-app-bar";
import preview from "#storybook/preview";

import {
  ExpandableListItem,
  ExternalLinkListItemAction,
  InternalLinkListItemAction,
  List,
  ListItem,
  ListItemAction,
  ListItemLabel,
  SelectableListItem,
} from ".";

const meta = preview.meta({
  title: "Components/List",
  component: List,
  args: { variant: "segmented" },
  argTypes: {
    children: { table: { disable: true } },
    selectionMode: { table: { disable: true } },
    keyboardNavigation: { table: { disable: true } },
    variant: { control: "select", options: ["standard", "segmented"] },
  },
  render: ({ variant }) => (
    <List
      variant={variant}
      aria-label="Contacts"
      style={{
        width: "min(400px, 90vw)",
        background: "var(--md-sys-color-surface-container-low)",
        padding: 8,
      }}
    >
      <ListItem leading={<MdSymbol>person</MdSymbol>} supporting="Product designer">
        Ali Connors
      </ListItem>
      <ListItem leading={<MdSymbol>person</MdSymbol>} overline="Team lead" supporting="Engineering">
        Sandra Adams
      </ListItem>
      <ListItem leading={<MdSymbol>group</MdSymbol>} trailing="12">
        All contacts
      </ListItem>
    </List>
  ),
});

export const Static = meta.story({});

const longHeadline = "A headline long enough to end with an ellipsis";
const longLabel = "Email notifications for every workspace update";
const longSupporting = "A supporting description that should stay on one line";
const longTrailing = "Updated yesterday by the design team";
const onLongContentAction = fn();

export const LongContent = meta.story({
  render: ({ variant }) => (
    <List
      variant={variant}
      aria-label="Long content"
      style={{
        width: "min(360px, calc(100vw - 48px))",
        background: "var(--md-sys-color-surface-container-low)",
        padding: 8,
      }}
    >
      <ListItem
        leading={<MdSymbol>person</MdSymbol>}
        overline="A role name that exceeds the available list width"
        supporting={longSupporting}
        trailing={longTrailing}
      >
        <ListItemAction onClick={onLongContentAction}>{longHeadline}</ListItemAction>
      </ListItem>
      <ListItem
        overline="A second overline that also needs truncation"
        supporting={longSupporting}
        trailing={<Switch id="long-content-switch" aria-labelledby="long-content-label" />}
      >
        <ListItemLabel id="long-content-label" htmlFor="long-content-switch">
          {longLabel}
        </ListItemLabel>
      </ListItem>
    </List>
  ),
  play: async ({ canvas, userEvent }) => {
    const action = canvas.getByRole("button", { name: longHeadline });
    await expect(action).toBeVisible();
    await userEvent.click(action);
    await expect(onLongContentAction).toHaveBeenCalled();
    const notificationSwitch = canvas.getByRole("switch", { name: longLabel });
    await userEvent.click(canvas.getByText(longLabel));
    await expect(notificationSwitch).toBeChecked();
  },
});

export const Actions = meta.story({
  render: ({ variant }) => (
    <List
      variant={variant}
      keyboardNavigation
      aria-label="Settings"
      style={{
        width: "min(400px, 90vw)",
        background: "var(--md-sys-color-surface-container-low)",
        padding: 8,
      }}
    >
      <ListItem
        leading={<MdSymbol>wifi</MdSymbol>}
        supporting="Home network"
        trailing={
          <IconButton tooltip="Wi-Fi details" onClick={fn()} icon={<MdSymbol>info</MdSymbol>} />
        }
      >
        <ListItemAction onClick={fn()}>Wi-Fi</ListItemAction>
      </ListItem>
      <ListItem
        leading={<MdSymbol>bluetooth</MdSymbol>}
        trailing={<Switch id="list-bluetooth" aria-labelledby="list-bluetooth-label" />}
      >
        <ListItemLabel id="list-bluetooth-label" htmlFor="list-bluetooth">
          Bluetooth
        </ListItemLabel>
      </ListItem>
      <ListItem leading={<MdSymbol>battery_full</MdSymbol>} supporting="82%">
        <ListItemAction disabled>Battery</ListItemAction>
      </ListItem>
    </List>
  ),
});

export const SelectionControls = meta.story({
  parameters: { layout: "padded", controls: { include: ["variant"] } },
  render: function SelectionControlsStory({ variant }) {
    const id = useId();
    const delivery = `${id}-delivery`;
    const standard = `${id}-standard`;
    const express = `${id}-express`;
    const tracking = `${id}-tracking`;

    return (
      <div style={{ maxInlineSize: 400, marginInline: "auto" }}>
        <fieldset style={{ border: 0, padding: 0, margin: 0, minInlineSize: 0 }}>
          <legend style={{ font: "var(--md-sys-typescale-title-small)" }}>Delivery speed</legend>
          <List variant={variant} aria-label="Delivery options">
            <ListItem
              leading={
                <RadioButton
                  id={standard}
                  name={delivery}
                  value="standard"
                  aria-labelledby={`${standard}-label`}
                  defaultChecked
                />
              }
            >
              <ListItemLabel id={`${standard}-label`} htmlFor={standard}>
                Standard delivery
              </ListItemLabel>
            </ListItem>
            <ListItem
              leading={
                <RadioButton
                  id={express}
                  name={delivery}
                  value="express"
                  aria-labelledby={`${express}-label`}
                />
              }
            >
              <ListItemLabel id={`${express}-label`} htmlFor={express}>
                Express delivery
              </ListItemLabel>
            </ListItem>
          </List>
        </fieldset>
        <List
          variant={variant}
          aria-label="Delivery notifications"
          style={{ marginBlockStart: 16 }}
        >
          <ListItem
            supporting="Receive an email when the parcel ships"
            trailing={<Checkbox id={tracking} aria-labelledby={`${tracking}-label`} />}
          >
            <ListItemLabel id={`${tracking}-label`} htmlFor={tracking}>
              Email tracking updates
            </ListItemLabel>
          </ListItem>
        </List>
      </div>
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText("Express delivery"));
    await expect(canvas.getByRole("radio", { name: "Express delivery" })).toBeChecked();
    await userEvent.click(canvas.getByText("Email tracking updates"));
    await expect(canvas.getByRole("checkbox", { name: "Email tracking updates" })).toBeChecked();
  },
});

export const DisabledSelectionControls = meta.story({
  parameters: { layout: "padded", controls: { include: ["variant"] } },
  render: function DisabledSelectionControlsStory({ variant }) {
    const id = useId();
    const wifi = `${id}-wifi`;
    const bluetooth = `${id}-bluetooth`;
    const notifications = `${id}-notifications`;
    const delivery = `${id}-delivery`;

    return (
      <div style={{ maxInlineSize: 400, marginInline: "auto" }}>
        <List variant={variant} aria-label="Settings">
          <ListItem trailing={<Switch id={wifi} aria-labelledby={`${wifi}-label`} />}>
            <ListItemLabel id={`${wifi}-label`} htmlFor={wifi}>
              Wi-Fi
            </ListItemLabel>
          </ListItem>
          <ListItem
            leading={<IconButton tooltip="Bluetooth details" icon={<MdSymbol>info</MdSymbol>} />}
            trailing={<Switch id={bluetooth} aria-labelledby={`${bluetooth}-label`} disabled />}
          >
            <ListItemLabel id={`${bluetooth}-label`} htmlFor={bluetooth}>
              Bluetooth
            </ListItemLabel>
          </ListItem>
          <ListItem
            trailing={
              <Checkbox id={notifications} aria-labelledby={`${notifications}-label`} disabled />
            }
          >
            <ListItemLabel id={`${notifications}-label`} htmlFor={notifications}>
              Email notifications
            </ListItemLabel>
          </ListItem>
        </List>
        <fieldset disabled style={{ border: 0, padding: 0, margin: "16px 0 0", minInlineSize: 0 }}>
          <legend style={{ font: "var(--md-sys-typescale-title-small)" }}>
            Delivery speed after checkout
          </legend>
          <List variant={variant} aria-label="Delivery options">
            <ListItem
              leading={
                <RadioButton
                  id={delivery}
                  name={`${id}-delivery-speed`}
                  value="express"
                  aria-labelledby={`${delivery}-label`}
                />
              }
            >
              <ListItemLabel id={`${delivery}-label`} htmlFor={delivery}>
                Express delivery
              </ListItemLabel>
            </ListItem>
          </List>
        </fieldset>
      </div>
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByText("Wi-Fi"));
    await expect(canvas.getByRole("switch", { name: "Wi-Fi" })).toBeChecked();
    await expect(canvas.getByRole("switch", { name: "Bluetooth" })).toBeDisabled();
    await expect(canvas.getByRole("checkbox", { name: "Email notifications" })).toBeDisabled();
    await expect(canvas.getByRole("radio", { name: "Express delivery" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Bluetooth details" })).toBeEnabled();
  },
});

const tracks = [
  { title: "Morning Light", artist: "The Wayfinders", album: "Open Skies", icon: "landscape" },
  { title: "After Hours", artist: "City Signals", album: "Night Drive", icon: "nightlight" },
  { title: "Coastal Air", artist: "Northbound", album: "Shorelines", icon: "waves" },
];

export const MultiAction = meta.story({
  parameters: { controls: { include: ["variant"] } },
  render: function MultiActionStory({ variant }) {
    const [bookmarked, setBookmarked] = useState<Array<string>>([]);

    return (
      <List
        variant={variant}
        keyboardNavigation
        aria-label="Tracks"
        style={{
          width: "min(440px, 90vw)",
          background: "var(--md-sys-color-surface-container-low)",
          padding: 8,
        }}
      >
        {tracks.map(({ title, artist, album, icon }) => (
          <ListItem
            key={title}
            threeLine
            leading={
              <span
                aria-hidden="true"
                style={{
                  width: 56,
                  height: 56,
                  display: "grid",
                  placeItems: "center",
                  borderRadius: "var(--md-sys-shape-extra-small)",
                  background: "var(--md-sys-color-secondary-container)",
                  color: "var(--md-sys-color-on-secondary-container)",
                }}
              >
                <MdSymbol>{icon}</MdSymbol>
              </span>
            }
            supporting={
              <>
                {artist}
                <br />
                {album}
              </>
            }
            trailing={
              <span style={{ display: "flex", gap: 16 }}>
                <IconButton
                  color="outlined"
                  width="narrow"
                  tooltip={`Bookmark ${title}`}
                  selected={bookmarked.includes(title)}
                  onClick={() =>
                    setBookmarked((previous) =>
                      previous.includes(title)
                        ? previous.filter((item) => item !== title)
                        : [...previous, title],
                    )
                  }
                  icon={<MdSymbol>bookmark</MdSymbol>}
                />
                <IconButton
                  color="standard"
                  width="narrow"
                  tooltip={`More options for ${title}`}
                  onClick={fn()}
                  icon={<MdSymbol>more_horiz</MdSymbol>}
                />
              </span>
            }
          >
            <ListItemAction onClick={fn()}>{title}</ListItemAction>
          </ListItem>
        ))}
      </List>
    );
  },
});

export const Links = meta.story({
  render: ({ variant }) => (
    <List
      variant={variant}
      keyboardNavigation
      aria-label="Resources"
      style={{
        width: "min(400px, 90vw)",
        background: "var(--md-sys-color-surface-container-low)",
        padding: 8,
      }}
    >
      <ListItem leading={<MdSymbol>calendar_month</MdSymbol>} supporting="Browse events">
        <InternalLinkListItemAction to="/{-$tab}">Calendar</InternalLinkListItemAction>
      </ListItem>
      <ListItem leading={<MdSymbol>open_in_new</MdSymbol>} supporting="Official component guidance">
        <ExternalLinkListItemAction href="https://m3.material.io/components/lists/specs">
          Material Design lists
        </ExternalLinkListItemAction>
      </ListItem>
      <ListItem supporting="Unavailable">
        <ExternalLinkListItemAction href="https://example.com" disabled>
          Archived resource
        </ExternalLinkListItemAction>
      </ListItem>
    </List>
  ),
});

export const CurrentLink = meta.story({
  render: ({ variant }) => (
    <List
      variant={variant}
      keyboardNavigation
      aria-label="Keysets to review"
      style={{
        width: "min(400px, 90vw)",
        background: "var(--md-sys-color-surface-container-low)",
        padding: 8,
      }}
    >
      <ListItem leading={<MdSymbol>keyboard</MdSymbol>} supporting="Invalid launch date">
        <ExternalLinkListItemAction href="#gmk-olivia">GMK Olivia</ExternalLinkListItemAction>
      </ListItem>
      <ListItem leading={<MdSymbol>keyboard</MdSymbol>} supporting="Price list left in the note">
        <ExternalLinkListItemAction href="#kat-lich" aria-current="page">
          KAT Lich
        </ExternalLinkListItemAction>
      </ListItem>
      <ListItem leading={<MdSymbol>keyboard</MdSymbol>} supporting="Thumbnail unavailable">
        <ExternalLinkListItemAction href="#sa-mizu">SA Mizu</ExternalLinkListItemAction>
      </ListItem>
    </List>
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

export const Expansion = meta.story({
  render: ({ variant }) => (
    <List
      variant={variant}
      keyboardNavigation
      aria-label="Projects"
      style={{
        width: "min(400px, calc(100vw - 48px))",
        background: "var(--md-sys-color-surface-container-low)",
        padding: 8,
      }}
    >
      <ExpandableListItem
        headline="Design"
        leading={<MdSymbol>folder</MdSymbol>}
        supporting="Due Friday"
      >
        <List variant={variant} keyboardNavigation aria-label="Design projects">
          <ListItem supporting="In progress">
            <ListItemAction onClick={fn()}>Research</ListItemAction>
          </ListItem>
          <ListItem supporting="Not started">
            <ListItemAction onClick={fn()}>Prototypes</ListItemAction>
          </ListItem>
        </List>
      </ExpandableListItem>
      <ExpandableListItem
        headline="Development"
        leading={<MdSymbol>folder</MdSymbol>}
        supporting="Due Monday"
      >
        <List variant={variant} aria-label="Development projects">
          <ListItem supporting="In progress">
            <ListItemAction onClick={fn()}>Implementation</ListItemAction>
          </ListItem>
          <ListItem supporting="Not started">
            <ListItemAction onClick={fn()}>Testing</ListItemAction>
          </ListItem>
        </List>
      </ExpandableListItem>
      <ListItem leading={<MdSymbol>archive</MdSymbol>}>
        <ListItemAction onClick={fn()}>Archive</ListItemAction>
      </ListItem>
    </List>
  ),
  play: async ({ canvas, userEvent }) => {
    const design = canvas.getByText("Design");
    await userEvent.click(design);
    await expect(canvas.getByText("Research")).toBeVisible();
    await userEvent.click(design);
    await expect(canvas.getByText("Research")).not.toBeVisible();
  },
});

export const ExpansionWithAction = meta.story({
  render: ({ variant }) => (
    <List variant={variant} aria-label="Projects" style={{ width: "min(400px, 90vw)" }}>
      <ExpandableListItem
        headline="Design"
        supporting="Due Friday"
        leading={<MdSymbol>folder</MdSymbol>}
        trailingAction={
          <IconButton
            width="narrow"
            tooltip="Project details"
            icon={<MdSymbol>info</MdSymbol>}
            onClick={fn()}
          />
        }
      >
        <List aria-label="Design projects">
          <ListItem>Research</ListItem>
        </List>
      </ExpandableListItem>
    </List>
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Project details" }));
    await expect(canvas.getByText("Research")).not.toBeVisible();
    await userEvent.click(canvas.getByText("Design"));
    await expect(canvas.getByText("Research")).toBeVisible();
  },
});

const onStickySettings = fn();

export const ExpansionUnderAppBar = meta.story({
  render: ({ variant }) => (
    <section
      aria-label="Scrollable page"
      style={{ inlineSize: 320, maxInlineSize: "100%", blockSize: 240, overflow: "auto" }}
    >
      <TopAppBar
        title="Projects"
        actions={
          <>
            <IconButton
              tooltip="Settings"
              icon={<MdSymbol>settings</MdSymbol>}
              onClick={onStickySettings}
            />
            <IconButton tooltip="Account" icon={<MdSymbol>account_circle</MdSymbol>} />
          </>
        }
      />
      <List variant={variant} aria-label="Projects" style={{ minBlockSize: 500 }}>
        <ExpandableListItem
          headline="Design"
          supporting="Due Friday"
          trailingAction={<IconButton tooltip="Edit project" icon={<MdSymbol>edit</MdSymbol>} />}
        >
          <List aria-label="Design projects">
            <ListItem>Research</ListItem>
          </List>
        </ExpandableListItem>
        <ExpandableListItem
          headline="Delivery"
          supporting="Due next week"
          trailingAction={<IconButton tooltip="Edit delivery" icon={<MdSymbol>edit</MdSymbol>} />}
        >
          <List aria-label="Delivery projects">
            <ListItem>Shipping</ListItem>
          </List>
        </ExpandableListItem>
      </List>
    </section>
  ),
  play: async ({ canvas, userEvent }) => {
    canvas.getByRole("region", { name: "Scrollable page" }).scrollTop = 45;
    await userEvent.click(canvas.getByRole("button", { name: "Settings" }));
    await expect(onStickySettings).toHaveBeenCalledOnce();
  },
});

function SelectionExample({
  variant,
  mode,
}: {
  variant: "standard" | "segmented";
  mode: "single" | "multiple";
}) {
  const [selected, setSelected] = useState<Array<string>>(["dog"]);
  function changeSelection(value: string, next: boolean) {
    setSelected((previous) =>
      mode === "single"
        ? [value]
        : next
          ? [...previous, value]
          : previous.filter((key) => key !== value),
    );
  }
  return (
    <List
      variant={variant}
      selectionMode={mode}
      aria-label="Pets"
      style={{
        width: "min(400px, 90vw)",
        background: "var(--md-sys-color-surface-container-low)",
        padding: 8,
      }}
    >
      <SelectableListItem
        selected={selected.includes("cat")}
        onSelectedChange={(next) => changeSelection("cat", next)}
        leading={<MdSymbol>pets</MdSymbol>}
      >
        Cat
      </SelectableListItem>
      <SelectableListItem
        selected={selected.includes("dog")}
        onSelectedChange={(next) => changeSelection("dog", next)}
        supporting="Friendly"
        leading={<MdSymbol>pets</MdSymbol>}
      >
        Dog
      </SelectableListItem>
      <SelectableListItem
        selected={selected.includes("rabbit")}
        onSelectedChange={(next) => changeSelection("rabbit", next)}
        disabled
      >
        Rabbit
      </SelectableListItem>
    </List>
  );
}

export const SingleSelection = meta.story({
  render: ({ variant }) => <SelectionExample variant={variant ?? "segmented"} mode="single" />,
  play: async ({ canvas, userEvent }) => {
    const dog = canvas.getByRole("option", { name: "Dog Friendly" });
    const cat = canvas.getByRole("option", { name: "Cat" });
    await userEvent.tab();
    await expect(dog).toHaveFocus();
    await userEvent.keyboard("{ArrowDown}");
    await expect(cat).toHaveFocus();
    await expect(dog).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard(" ");
    await expect(cat).toHaveAttribute("aria-selected", "true");
  },
});

export const MultipleSelection = meta.story({
  render: ({ variant }) => <SelectionExample variant={variant ?? "segmented"} mode="multiple" />,
});
