import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { ExternalLinkTab, Tab, TabList, TabNav, TabPanel, Tabs } from "./index";
import type { TabsProps } from "./index";

type DemoProps = Pick<TabsProps, "onValueChange"> & {
  disabled?: boolean;
  orientation?: "horizontal" | "vertical";
  dir?: "ltr" | "rtl";
};

interface ControlledProps {
  value: string;
}

function Demo({ disabled = false, orientation = "horizontal", dir, onValueChange }: DemoProps) {
  return (
    <Tabs defaultValue="calendar" dir={dir} onValueChange={onValueChange}>
      <TabList aria-label="Explore" orientation={orientation}>
        <Tab value="calendar">Calendar</Tab>
        <Tab value="live" disabled={disabled}>
          Live
        </Tab>
        <Tab value="archive">Archive</Tab>
      </TabList>
      <TabPanel value="calendar">Upcoming releases</TabPanel>
      <TabPanel value="live">Open group buys</TabPanel>
      <TabPanel value="archive">Previous sets</TabPanel>
    </Tabs>
  );
}

test("arrow keys select local content, skip disabled tabs and keep one tab stop", async () => {
  const changed = vi.fn<NonNullable<TabsProps["onValueChange"]>>();
  await page.render(<Demo disabled onValueChange={changed} />);
  const calendar = page.getByRole("tab", { name: "Calendar", exact: true });
  const archive = page.getByRole("tab", { name: "Archive", exact: true });
  await userEvent.tab();
  await expect.element(calendar).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(archive).toHaveFocus();
  await expect.element(archive).toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Archive" }))
    .toHaveTextContent("Previous sets");
  await expect.element(page.getByRole("tabpanel", { name: "Calendar" })).not.toBeInTheDocument();
  await userEvent.tab();
  await expect.element(page.getByRole("tabpanel", { name: "Archive" })).toHaveFocus();
  await userEvent.tab({ shift: true });
  await expect.element(archive).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(calendar).toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect.element(archive).toHaveFocus();
  await userEvent.keyboard("{Home}");
  await expect.element(calendar).toHaveFocus();
  expect(changed.mock.calls).toEqual([["archive"], ["calendar"], ["archive"], ["calendar"]]);
});

test("horizontal arrows follow RTL and vertical arrows follow the list orientation", async () => {
  const screen = await page.render(<Demo dir="rtl" />);
  await userEvent.tab();
  await userEvent.keyboard("{ArrowLeft}");
  await expect.element(page.getByRole("tab", { name: "Live" })).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("tab", { name: "Calendar", exact: true })).toHaveFocus();
  await screen.rerender(<Demo orientation="vertical" />);
  await userEvent.keyboard("{ArrowDown}");
  await expect.element(page.getByRole("tab", { name: "Live" })).toHaveFocus();
  await expect
    .element(page.getByRole("tabpanel", { name: "Live" }))
    .toHaveTextContent("Open group buys");
  await userEvent.keyboard("{ArrowUp}");
  await expect.element(page.getByRole("tab", { name: "Calendar", exact: true })).toHaveFocus();
});

test("controlled selection waits for the parent and preserves mounted panel content", async () => {
  const changed = vi.fn<NonNullable<TabsProps["onValueChange"]>>();
  function Controlled({ value }: ControlledProps) {
    return (
      <Tabs value={value} onValueChange={changed}>
        <TabList aria-label="Details">
          <Tab value="details">Details</Tab>
          <Tab value="notes">Notes</Tab>
        </TabList>
        <TabPanel value="details">
          <label>
            Draft
            <input defaultValue="My draft" />
          </label>
        </TabPanel>
        <TabPanel value="notes">Saved notes</TabPanel>
      </Tabs>
    );
  }
  const screen = await page.render(<Controlled value="details" />);
  await page.getByRole("textbox", { name: "Draft" }).fill("Keep this draft");
  await page.getByRole("tab", { name: "Notes" }).click();
  expect(changed).toHaveBeenCalledExactlyOnceWith("notes");
  await expect.element(page.getByRole("tabpanel", { name: "Details" })).toBeVisible();
  await screen.rerender(<Controlled value="notes" />);
  await expect.element(page.getByRole("tabpanel", { name: "Notes" })).toBeVisible();
  await screen.rerender(<Controlled value="details" />);
  await expect.element(page.getByRole("textbox", { name: "Draft" })).toHaveValue("Keep this draft");
});

test("disabled and cancelled actions cannot change selection, including after availability changes", async () => {
  const changed = vi.fn<NonNullable<TabsProps["onValueChange"]>>();
  const screen = await page.render(
    <Tabs defaultValue="missing" onValueChange={changed}>
      <TabList aria-label="Details">
        <Tab value="details" disabled>
          Details
        </Tab>
        <Tab value="notes" aria-disabled>
          Notes
        </Tab>
        <Tab value="archive" onClick={(event) => event.preventDefault()}>
          Archive
        </Tab>
      </TabList>
      <TabPanel value="archive">Archived content</TabPanel>
    </Tabs>,
  );
  await userEvent.tab();
  await expect.element(page.getByRole("tab", { name: "Archive" })).toHaveFocus();
  await page.getByRole("tab", { name: "Notes" }).click({ force: true });
  await page.getByRole("tab", { name: "Archive" }).click();
  await userEvent.keyboard("{Enter}");
  expect(changed).not.toHaveBeenCalled();
  await screen.rerender(<Demo disabled />);
  await page.getByRole("tab", { name: "Calendar", exact: true }).click();
  await expect.element(page.getByRole("tab", { name: "Calendar", exact: true })).toHaveFocus();
  await screen.rerender(<Demo />);
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("tab", { name: "Live" })).toHaveFocus();
  await expect.element(page.getByRole("tabpanel", { name: "Live" })).toBeVisible();
});

test("navigation tabs retain link semantics and block disabled destinations", async () => {
  const activate = vi.fn<() => void>();
  await page.render(
    <TabNav aria-label="Explore views">
      <ExternalLinkTab
        href="#calendar"
        aria-current="page"
        onClick={(event) => {
          event.preventDefault();
          activate();
        }}
      >
        Calendar
      </ExternalLinkTab>
      <ExternalLinkTab href="#live" aria-disabled onClick={activate} onAuxClick={activate}>
        Live
      </ExternalLinkTab>
    </TabNav>,
  );
  await expect.element(page.getByRole("navigation", { name: "Explore views" })).toBeVisible();
  await expect.element(page.getByRole("tablist")).not.toBeInTheDocument();
  const live = page.getByRole("link", { name: "Live" });
  await live.click({ force: true });
  await live.click({ button: "middle", force: true });
  expect(activate).not.toHaveBeenCalled();
});
