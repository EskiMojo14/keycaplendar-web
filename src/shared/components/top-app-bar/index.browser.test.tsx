import { expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { Tab, TabList, TabPanel, Tabs } from "#/shared/components/tabs";

import { TopAppBar } from "./index";

test("the title and optional controls retain native heading and keyboard behavior", async () => {
  const goBack = vi.fn<() => void>();
  const search = vi.fn<() => void>();
  await page.render(
    <TopAppBar
      title="Calendar"
      subtitle="Upcoming sets"
      headingLevel={2}
      navigation={
        <IconButton
          aria-label="Go back"
          color="standard"
          icon={<MdSymbol>arrow_back</MdSymbol>}
          onClick={goBack}
        />
      }
      actions={
        <IconButton
          aria-label="Search"
          color="standard"
          icon={<MdSymbol>search</MdSymbol>}
          onClick={search}
        />
      }
    />,
  );

  await expect.element(page.getByRole("heading", { name: "Calendar", level: 2 })).toBeVisible();
  await expect.element(page.getByText("Upcoming sets")).toBeVisible();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Go back" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(goBack).toHaveBeenCalledOnce();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Search" })).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(search).toHaveBeenCalledOnce();
});

test("the app bar stays visible when its container scrolls", async () => {
  await page.render(
    <section aria-label="Scrollable page" style={{ height: 300, overflow: "auto" }}>
      <TopAppBar title="Calendar" />
      <div style={{ height: 1000 }}>Page content</div>
    </section>,
  );

  const scroller = page.getByRole("region", { name: "Scrollable page" });
  const heading = page.getByRole("heading", { name: "Calendar", level: 1 });
  const initialTop = heading.element().getBoundingClientRect().top;
  scroller.element().scrollTop = 500;
  await expect.poll(() => scroller.element().scrollTop).toBeGreaterThan(0);
  await expect.element(heading).toBeVisible();
  expect(heading.element().getBoundingClientRect().top).toBeCloseTo(initialTop);
});

test("the forwarded ref stays attached on rerender and updates when replaced", async () => {
  const firstRef = vi.fn<(element: HTMLElement | null) => void>();
  const secondRef = vi.fn<(element: HTMLElement | null) => void>();
  const result = await page.render(<TopAppBar title="Calendar" ref={firstRef} />);
  const header = page.getByRole("banner").element();

  expect(firstRef).toHaveBeenCalledExactlyOnceWith(header);
  await result.rerender(<TopAppBar title="Updated calendar" ref={firstRef} />);
  expect(firstRef).toHaveBeenCalledOnce();

  await result.rerender(<TopAppBar title="Updated calendar" ref={secondRef} />);
  expect(firstRef).toHaveBeenLastCalledWith(null);
  expect(secondRef).toHaveBeenCalledExactlyOnceWith(header);

  await result.rerender(<></>);
  expect(secondRef).toHaveBeenLastCalledWith(null);
});

test("tabs stay with the app bar while scrolling and continue to switch panels", async () => {
  await page.render(
    <Tabs defaultValue="upcoming">
      <section aria-label="Scrollable page" style={{ height: 300, overflow: "auto" }}>
        <TopAppBar
          title="Calendar"
          tabs={
            <TabList aria-label="Calendar views">
              <Tab value="upcoming">Upcoming</Tab>
              <Tab value="live">Live</Tab>
            </TabList>
          }
        />
        <div style={{ minHeight: 1000 }}>
          <TabPanel value="upcoming">Upcoming releases</TabPanel>
          <TabPanel value="live">Live releases</TabPanel>
        </div>
      </section>
    </Tabs>,
  );

  const scroller = page.getByRole("region", { name: "Scrollable page" });
  const heading = page.getByRole("heading", { name: "Calendar", level: 1 });
  const upcoming = page.getByRole("tab", { name: "Upcoming" });
  const live = page.getByRole("tab", { name: "Live" });
  const headingTop = heading.element().getBoundingClientRect().top;
  const tabsTop = upcoming.element().getBoundingClientRect().top;
  scroller.element().scrollTop = 500;
  await expect.poll(() => scroller.element().scrollTop).toBeGreaterThan(0);
  await expect.element(heading).toBeVisible();
  await expect.element(upcoming).toBeVisible();
  expect(heading.element().getBoundingClientRect().top).toBeCloseTo(headingTop);
  expect(upcoming.element().getBoundingClientRect().top).toBeCloseTo(tabsTop);

  await upcoming.click();
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(live).toHaveFocus();
  await expect.element(upcoming).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{Enter}");
  await expect.element(live).toHaveAttribute("aria-selected", "true");
  await expect.element(page.getByText("Live releases")).toBeVisible();
});
