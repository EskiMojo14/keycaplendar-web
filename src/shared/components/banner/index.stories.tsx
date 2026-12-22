import { useState } from "react";
import { Provider } from "react-redux";
import { expect, fn, waitFor } from "storybook/test";

import {
  ExternalLinkNavigationItem,
  NavigationRail,
  NavigationRailLayout,
} from "#/shared/components/navigation-rail";
import { MdSymbol } from "#/shared/components/symbol";
import { Tab, TabList, TabPanel, TabPanels, Tabs } from "#/shared/components/tabs";
import { TopAppBar } from "#/shared/components/top-app-bar";
import { showBanner, type BannerOptions } from "#/shared/lib/banner";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";

import { BannerHost } from ".";

interface BannerStoryProps {
  banners: Array<BannerOptions>;
  /** Puts primary tabs in the app bar and their panels in the main content. */
  tabs?: boolean;
}

const tabs = ["Calendar", "Live", "Ideas"] as const;

/** Shares the app bar's height with the scroller, as the application shell does. */
function measureAppBar(bar: HTMLElement | null) {
  const scroller = bar?.parentElement;
  if (!bar || !scroller) return undefined;
  const observer = new ResizeObserver(() => {
    scroller.style.setProperty("--app-bar-block-size", `${bar.getBoundingClientRect().height}px`);
  });
  observer.observe(bar);
  return () => observer.disconnect();
}

function PageContent({ label }: { label: string }) {
  return Array.from({ length: 12 }, (_, index) => (
    <p key={index}>
      {label} content continues below the banner. In wide layouts, the banner stays under the app
      bar while this content scrolls.
    </p>
  ));
}

function BannerStory({ banners, tabs: withTabs = false }: BannerStoryProps) {
  const [store] = useState(() => {
    const created = makeStore();
    for (const banner of banners) created.dispatch(showBanner(banner));
    return created;
  });
  const layout = (
    <NavigationRailLayout
      navigation={
        <NavigationRail aria-label="Primary">
          <ExternalLinkNavigationItem href="#explore" icon={<MdSymbol>explore</MdSymbol>}>
            Explore
          </ExternalLinkNavigationItem>
          <ExternalLinkNavigationItem href="#search" icon={<MdSymbol>search</MdSymbol>}>
            Search
          </ExternalLinkNavigationItem>
        </NavigationRail>
      }
      header={
        <>
          <TopAppBar
            ref={measureAppBar}
            title="Explore"
            tabs={
              withTabs && (
                <TabList aria-label="Explore keycap sets">
                  {tabs.map((tab) => (
                    <Tab key={tab} value={tab}>
                      {tab}
                    </Tab>
                  ))}
                </TabList>
              )
            }
          />
          <BannerHost />
        </>
      }
    >
      {withTabs ? (
        <TabPanels>
          {tabs.map((tab) => (
            <TabPanel key={tab} value={tab}>
              <PageContent label={tab} />
            </TabPanel>
          ))}
        </TabPanels>
      ) : (
        <PageContent label="Page" />
      )}
    </NavigationRailLayout>
  );
  return (
    <Provider store={store}>
      {withTabs ? <Tabs defaultValue={tabs[0]}>{layout}</Tabs> : layout}
    </Provider>
  );
}

const meta = preview.meta({
  title: "Components/Banner",
  component: BannerStory,
  parameters: {
    layout: "fullscreen",
    controls: { disable: true },
    docs: {
      description: {
        component:
          "Queued banners show one prominent, succinct message at a time below the top app bar. They stay until the user dismisses them or chooses their action, or until their owner removes them when the condition resolves.",
      },
    },
  },
  args: { banners: [] },
});

export const Default = meta.story({
  args: {
    banners: [
      {
        message: "An admin reset your display name and profile picture.",
        icon: "account_circle",
        actions: [
          { label: "Dismiss", onClick: fn() },
          { label: "Edit profile", onClick: fn() },
        ],
        sound: "none",
      },
    ],
  },
  play: async ({ args, canvas, userEvent }) => {
    const [dismiss, edit] = args.banners[0]?.actions ?? [];
    await userEvent.click(await canvas.findByRole("button", { name: "Edit profile" }));
    await expect(edit?.onClick).toHaveBeenCalledOnce();
    await expect(dismiss?.onClick).not.toHaveBeenCalled();
    await waitFor(() => expect(canvas.queryByRole("region", { name: "Announcement" })).toBeNull());
  },
});

export const TwoActions = meta.story({
  args: {
    banners: [
      {
        message: "Your password was changed on another device. Please sign in again.",
        actions: [
          { label: "Continue as a guest", onClick: fn() },
          { label: "Sign in", onClick: fn() },
        ],
        sound: "none",
      },
    ],
  },
});

export const MessageOnly = meta.story({
  args: {
    banners: [{ message: "Group buy dates are shown in your local time zone.", sound: "none" }],
  },
});

export const ErrorTone = meta.story({
  name: "Error",
  args: {
    banners: [
      {
        message: "Your saved sets couldn't be loaded. Saving and removing sets is unavailable.",
        icon: "sync_problem",
        tone: "error",
        actions: [{ label: "Dismiss" }, { label: "Retry", onClick: fn() }],
        sound: "none",
      },
    ],
  },
});

export const LongMessage = meta.story({
  args: {
    banners: [
      {
        message:
          "Keycaplendar will be read-only on Saturday from 09:00 to 11:00 while we move to a new database. You can still browse sets, but saving sets and editing keysets will be unavailable during this time.",
        icon: "info",
        actions: [{ label: "Got it" }, { label: "Learn more", onClick: fn() }],
        sound: "none",
      },
    ],
  },
});

export const Queued = meta.story({
  args: {
    banners: [
      {
        message: "First announcement.",
        icon: "info",
        actions: [{ label: "Dismiss", onClick: fn() }],
        sound: "none",
      },
      { message: "Second announcement.", icon: "warning", sound: "none" },
    ],
  },
  play: async ({ args, canvas, userEvent }) => {
    await waitFor(() => expect(canvas.getByText("First announcement.")).toBeVisible());
    await expect(canvas.queryByText("Second announcement.")).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "Dismiss" }));
    await expect(args.banners[0]?.actions?.[0].onClick).toHaveBeenCalledOnce();
    await waitFor(() => expect(canvas.getByText("Second announcement.")).toBeVisible());
  },
});

export const WithTabs = meta.story({
  args: {
    tabs: true,
    banners: [
      {
        message: "Your saved sets couldn't be loaded. Saving and removing sets is unavailable.",
        icon: "sync_problem",
        tone: "error",
        actions: [{ label: "Dismiss" }, { label: "Retry", onClick: fn() }],
        sound: "none",
      },
    ],
  },
  play: async ({ canvas, userEvent }) => {
    await waitFor(() => expect(canvas.getByText(/saved sets couldn't be loaded/)).toBeVisible());
    await userEvent.click(canvas.getByRole("tab", { name: "Live" }));
    await waitFor(() => expect(canvas.getAllByText(/^Live content/)[0]).toBeVisible());
    // Switching tabs keeps the banner.
    await expect(canvas.getByText(/saved sets couldn't be loaded/)).toBeVisible();
  },
});
