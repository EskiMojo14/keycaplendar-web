import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import {
  createRef,
  useLayoutEffect,
  useState,
  type MouseEventHandler,
  type ReactElement,
} from "react";
import { beforeEach, expect, test, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser";
import { WebHaptics } from "web-haptics";

import { Fab } from "#/shared/components/buttons/fab";
import { SoundContext } from "#/shared/components/prefs/context";
import { MdSymbol } from "#/shared/components/symbol";

import {
  ExternalLinkNavigationItem,
  InternalLinkNavigationItem,
  NavigationRail,
  NavigationRailLayout,
} from ".";

const footerWithLink = (
  <footer>
    <a href="https://example.com/contact">Contact</a>
  </footer>
);

function pageOverflow() {
  const root = document.scrollingElement ?? document.documentElement;
  return root.scrollHeight - root.clientHeight;
}

beforeEach(async () => {
  await page.viewport(1024, 768);
});

test("hiding mobile navigation removes its links from keyboard access and restores them", async () => {
  await page.viewport(390, 800);
  const fab = <Fab tooltip="Create plan" icon={<MdSymbol>add</MdSymbol>} />;
  const { rerender } = await page.render(
    <NavigationRail aria-label="Primary" fab={fab}>
      <ExternalLinkNavigationItem href="#calendar" icon={<MdSymbol>calendar_month</MdSymbol>}>
        Calendar
      </ExternalLinkNavigationItem>
    </NavigationRail>,
  );
  await expect.element(page.getByRole("link", { name: "Calendar" })).toBeVisible();
  await rerender(
    <NavigationRail aria-label="Primary" hideOnMobile fab={fab}>
      <ExternalLinkNavigationItem href="#calendar" icon={<MdSymbol>calendar_month</MdSymbol>}>
        Calendar
      </ExternalLinkNavigationItem>
    </NavigationRail>,
  );
  await expect.element(page.getByRole("link", { name: "Calendar" })).not.toBeInTheDocument();
  await expect.element(page.getByRole("button", { name: "Create plan" })).not.toBeInTheDocument();
  await page.viewport(905, 800);
  await expect.element(page.getByRole("link", { name: "Calendar" })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Create plan" })).toBeVisible();
  await page.viewport(390, 800);
  await expect.element(page.getByRole("link", { name: "Calendar" })).not.toBeInTheDocument();
  await rerender(
    <NavigationRail aria-label="Primary" fab={fab}>
      <ExternalLinkNavigationItem href="#calendar" icon={<MdSymbol>calendar_month</MdSymbol>}>
        Calendar
      </ExternalLinkNavigationItem>
    </NavigationRail>,
  );
  await expect.element(page.getByRole("link", { name: "Calendar" })).toBeVisible();
  await userEvent.tab();
  await expect.element(page.getByRole("button", { name: "Create plan" })).toHaveFocus();
  await userEvent.tab();
  await expect.element(page.getByRole("link", { name: "Calendar" })).toHaveFocus();
});

function RemovableFabDemo() {
  const [visible, setVisible] = useState(true);
  return (
    <>
      <NavigationRail
        fab={visible ? <Fab tooltip="Create plan" icon={<MdSymbol>add</MdSymbol>} /> : null}
      />
      <button type="button" onClick={() => setVisible(!visible)}>
        Toggle action
      </button>
    </>
  );
}

test("removing a FAB makes it unavailable and it can be added again", async () => {
  await page.render(<RemovableFabDemo />);
  await expect.element(page.getByRole("button", { name: "Create plan" })).toBeVisible();
  await page.getByRole("button", { name: "Toggle action" }).click();
  await expect.element(page.getByRole("button", { name: "Create plan" })).not.toBeInTheDocument();
  await page.getByRole("button", { name: "Toggle action" }).click();
  await expect.element(page.getByRole("button", { name: "Create plan" })).toBeVisible();
});

test("a FAB returns safely when its collapse is interrupted", async () => {
  const navigationRef = createRef<HTMLElement>();
  const collapseAnimations: Array<Animation> = [];
  function Demo() {
    const [visible, setVisible] = useState(true);
    useLayoutEffect(() => {
      if (visible) return;
      // Hold the real exit while browser automation delivers the return action.
      const animations = navigationRef.current?.getAnimations({ subtree: true }) ?? [];
      for (const animation of animations) {
        animation.pause();
        const duration = animation.effect?.getComputedTiming().duration;
        if (typeof duration === "number") animation.currentTime = duration / 2;
        collapseAnimations.push(animation);
      }
    }, [visible]);
    return (
      <>
        <NavigationRail
          ref={navigationRef}
          fab={visible ? <Fab tooltip="Create plan" icon={<MdSymbol>add</MdSymbol>} /> : null}
        />
        <button type="button" onClick={() => setVisible(!visible)}>
          Toggle action
        </button>
      </>
    );
  }
  await page.render(<Demo />);
  const fab = page.getByRole("button", { name: "Create plan" });
  await expect.element(fab).toBeVisible();
  const toggle = page.getByRole("button", { name: "Toggle action" });
  await toggle.click();
  expect(collapseAnimations.length).toBeGreaterThan(0);
  await userEvent.keyboard("{Enter}");
  await expect.element(fab).toBeVisible();
  await fab.click();
  await expect.element(fab).toBeVisible();
});

test("changing FABs keeps only the latest action accessible through rapid changes", async () => {
  const activate = vi.fn<() => void>();
  const actions: Array<ReactElement> = [
    <Fab key="create" tooltip="Create plan" icon={<MdSymbol>add</MdSymbol>} />,
    <Fab key="edit" tooltip="Edit plan" icon={<MdSymbol>edit</MdSymbol>} />,
    <Fab
      key="delete"
      tooltip="Delete plan"
      icon={<MdSymbol>delete</MdSymbol>}
      onClick={activate}
    />,
  ];
  function Demo() {
    const [index, setIndex] = useState(0);
    return (
      <>
        <button type="button" onClick={() => setIndex((current) => (current + 1) % actions.length)}>
          Change action
        </button>
        <NavigationRail fab={actions[index]} />
      </>
    );
  }
  await page.render(<Demo />);
  await expect.element(page.getByRole("button", { name: "Create plan" })).toBeVisible();
  await page.getByRole("button", { name: "Change action" }).click();
  await userEvent.keyboard("{Enter}");
  await expect.element(page.getByRole("button", { name: "Create plan" })).not.toBeInTheDocument();
  await expect.element(page.getByRole("button", { name: "Edit plan" })).not.toBeInTheDocument();
  const latest = page.getByRole("button", { name: "Delete plan" });
  await expect.element(latest).toBeVisible();
  await userEvent.tab();
  await expect.element(latest).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(activate).toHaveBeenCalledOnce();
  await expect.element(latest).toBeVisible();
});

test("the same FAB element retains the action and focus across rerenders", async () => {
  const activate = vi.fn<() => void>();
  const first = <Fab tooltip="Create plan" icon={<MdSymbol>add</MdSymbol>} />;
  const second = <Fab tooltip="Edit plan" icon={<MdSymbol>edit</MdSymbol>} onClick={activate} />;
  const { rerender } = await page.render(<NavigationRail fab={first} />);

  await rerender(<NavigationRail fab={second} />);
  const edit = page.getByRole("button", { name: "Edit plan" });
  await expect.element(edit).toBeVisible();
  await edit.click();
  expect(activate).toHaveBeenCalledOnce();
  await rerender(<NavigationRail fab={second} />);
  await expect.element(edit).toHaveFocus();
  await rerender(<NavigationRail fab={first} />);
  await expect.element(page.getByRole("button", { name: "Create plan" })).toBeVisible();
});

test("navigation preserves native link names, current-page state and Tab/Enter behavior", async () => {
  const activate = vi.fn<MouseEventHandler<HTMLAnchorElement>>((event) => event.preventDefault());
  await page.render(
    <NavigationRail aria-label="Primary">
      <ExternalLinkNavigationItem
        href="#calendar"
        icon={<MdSymbol>calendar_month</MdSymbol>}
        aria-current="page"
        onClick={activate}
      >
        Calendar
      </ExternalLinkNavigationItem>
      <ExternalLinkNavigationItem href="#saved" icon={<MdSymbol>bookmarks</MdSymbol>}>
        Saved
      </ExternalLinkNavigationItem>
    </NavigationRail>,
  );
  const calendar = page.getByRole("link", { name: "Calendar", exact: true });
  await expect.element(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
  await expect.element(page.getByRole("list")).toBeVisible();
  await expect.element(calendar).toHaveAttribute("aria-current", "page");
  await expect.element(calendar).toHaveAttribute("href", "#calendar");
  await userEvent.tab();
  await expect.element(calendar).toHaveFocus();
  await userEvent.keyboard("{ArrowDown} ");
  await expect.element(calendar).toHaveFocus();
  expect(activate).not.toHaveBeenCalled();
  await userEvent.keyboard("{Enter}");
  expect(activate).toHaveBeenCalledOnce();
  await userEvent.tab();
  await expect.element(page.getByRole("link", { name: "Saved" })).toHaveFocus();
});

test("resizing preserves the focused link and keeps the final page action reachable", async () => {
  const activate = vi.fn<() => void>();
  await page.render(
    <NavigationRailLayout
      navigation={
        <NavigationRail aria-label="Primary">
          <ExternalLinkNavigationItem href="#calendar" icon={<MdSymbol>calendar_month</MdSymbol>}>
            Calendar
          </ExternalLinkNavigationItem>
          <ExternalLinkNavigationItem href="#saved" icon={<MdSymbol>bookmarks</MdSymbol>}>
            Saved
          </ExternalLinkNavigationItem>
        </NavigationRail>
      }
      contentProps={{ "aria-label": "Page content" }}
    >
      <h1>Calendar</h1>
      <div style={{ minHeight: "1800px" }}>Plans for the year</div>
      <button type="button" onClick={activate}>
        Create plan
      </button>
    </NavigationRailLayout>,
  );
  await userEvent.tab();
  await userEvent.tab();
  const saved = page.getByRole("link", { name: "Saved" });
  await expect.element(saved).toHaveFocus();
  await page.viewport(375, 667);
  await expect.element(saved).toHaveFocus();
  await expect.element(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
  await page.viewport(768, 1024);
  await expect.element(saved).toHaveFocus();
  await page.getByRole("button", { name: "Create plan" }).click();
  expect(activate).toHaveBeenCalledOnce();
  await page.viewport(1024, 768);
  await expect.element(saved).toHaveAttribute("href", "#saved");
});

function HideableNavigationLayout({ hideOnMobile }: { hideOnMobile: boolean }) {
  return (
    <NavigationRailLayout
      navigation={
        <NavigationRail aria-label="Primary" hideOnMobile={hideOnMobile}>
          <ExternalLinkNavigationItem href="#calendar" icon={<MdSymbol>calendar_month</MdSymbol>}>
            Calendar
          </ExternalLinkNavigationItem>
        </NavigationRail>
      }
    >
      <div style={{ minHeight: "1800px" }}>Plans for the year</div>
    </NavigationRailLayout>
  );
}

test("bottom navigation never makes the page itself scroll", async () => {
  await page.viewport(390, 800);
  const { rerender } = await page.render(<HideableNavigationLayout hideOnMobile={false} />);
  await expect.element(page.getByRole("link", { name: "Calendar" })).toBeVisible();
  expect(pageOverflow()).toBe(0);
  await rerender(<HideableNavigationLayout hideOnMobile />);
  await expect.element(page.getByRole("link", { name: "Calendar" })).not.toBeInTheDocument();
  await Promise.all(document.getAnimations().map((animation) => animation.finished));
  expect(pageOverflow()).toBe(0);
});

test("the same FAB stays usable in the rail and above bottom navigation", async () => {
  const activate = vi.fn<() => void>();
  await page.render(
    <NavigationRailLayout
      navigation={
        <NavigationRail
          aria-label="Primary"
          fab={
            <Fab
              tooltip="Create plan"
              icon={<MdSymbol>add</MdSymbol>}
              size="large"
              onClick={activate}
            />
          }
        >
          <ExternalLinkNavigationItem href="#calendar" icon={<MdSymbol>calendar_month</MdSymbol>}>
            Calendar
          </ExternalLinkNavigationItem>
        </NavigationRail>
      }
    >
      <h1>Calendar</h1>
      <div style={{ minHeight: "1800px" }}>Plans for the year</div>
      <button type="button">Final action</button>
    </NavigationRailLayout>,
  );
  const fab = page.getByRole("button", { name: "Create plan" });
  const navigation = page.getByRole("navigation", { name: "Primary" });
  await userEvent.tab();
  await expect.element(fab).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  expect(activate).toHaveBeenCalledOnce();

  await page.viewport(375, 667);
  await expect.element(fab).toHaveFocus();
  await expect
    .poll(
      () =>
        fab.element().getBoundingClientRect().bottom <=
        navigation.element().getBoundingClientRect().top,
    )
    .toBe(true);
  await fab.click();
  expect(activate).toHaveBeenCalledTimes(2);
  const floatingTop = fab.element().getBoundingClientRect().top;
  const finalAction = page.getByRole("button", { name: "Final action" });
  await finalAction.click();
  await expect
    .poll(
      () =>
        finalAction.element().getBoundingClientRect().bottom <=
        fab.element().getBoundingClientRect().top,
    )
    .toBe(true);
  await expect
    .poll(() => Math.abs(fab.element().getBoundingClientRect().top - floatingTop))
    .toBeLessThan(1);

  await page.viewport(1024, 768);
  await expect.element(fab).toBeVisible();
});

test("a mobile FAB leaves the footer beside bottom navigation instead of lifting it", async () => {
  await page.viewport(375, 667);
  const fab = <Fab tooltip="Create plan" icon={<MdSymbol>add</MdSymbol>} />;
  function Demo() {
    const [visible, setVisible] = useState(true);
    return (
      <NavigationRailLayout
        navigation={
          <NavigationRail aria-label="Primary" fab={visible ? fab : null}>
            <ExternalLinkNavigationItem href="#calendar" icon={<MdSymbol>calendar_month</MdSymbol>}>
              Calendar
            </ExternalLinkNavigationItem>
          </NavigationRail>
        }
        footer={footerWithLink}
      >
        <h1>Calendar</h1>
        <button type="button" onClick={() => setVisible(!visible)}>
          Toggle action
        </button>
      </NavigationRailLayout>
    );
  }
  await page.render(<Demo />);
  const footer = page.getByRole("contentinfo");
  const navigation = page.getByRole("navigation", { name: "Primary" });
  await expect
    .poll(() =>
      Math.abs(
        footer.element().getBoundingClientRect().bottom -
          navigation.element().getBoundingClientRect().top,
      ),
    )
    .toBeLessThan(1);
  const originalTop = footer.element().getBoundingClientRect().top;
  await page.getByRole("button", { name: "Toggle action" }).click();
  await expect
    .poll(() => Math.abs(footer.element().getBoundingClientRect().top - originalTop))
    .toBeLessThan(1);
  await page.getByRole("link", { name: "Contact" }).click({ trial: true });
});

test("the footer link follows page content and stays reachable on mobile", async () => {
  await page.viewport(375, 667);
  await page.render(
    <NavigationRailLayout
      navigation={
        <NavigationRail aria-label="Primary">
          <ExternalLinkNavigationItem href="#calendar" icon={<MdSymbol>calendar_month</MdSymbol>}>
            Calendar
          </ExternalLinkNavigationItem>
        </NavigationRail>
      }
      footer={footerWithLink}
    >
      <h1>Calendar</h1>
      <div style={{ minHeight: "1800px" }}>Plans for the year</div>
    </NavigationRailLayout>,
  );
  const footer = page.getByRole("contentinfo");
  const link = page.getByRole("link", { name: "Contact" });
  await expect.element(footer).toBeInTheDocument();
  await userEvent.tab();
  await userEvent.tab();
  await expect.element(page.getByRole("main")).toHaveFocus();
  await userEvent.keyboard("{End}");
  await expect
    .poll(() => {
      const linkBounds = link.element().getBoundingClientRect();
      const navigation = page.getByRole("navigation", { name: "Primary" }).element();
      return linkBounds.bottom <= navigation.getBoundingClientRect().top;
    })
    .toBe(true);
  await userEvent.tab();
  await expect.element(link).toHaveFocus();
  await expect.element(link).toBeVisible();
  await expect.element(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
});

test("disabled destinations block pointer, auxiliary and keyboard activation", async () => {
  const activate = vi.fn<MouseEventHandler<HTMLAnchorElement>>((event) => event.preventDefault());
  await page.render(
    <NavigationRail aria-label="Primary">
      <ExternalLinkNavigationItem
        href="https://example.com/calendar"
        icon={<MdSymbol>calendar_month</MdSymbol>}
        disabled
        onClick={activate}
        onAuxClick={activate}
      >
        Calendar
      </ExternalLinkNavigationItem>
      <ExternalLinkNavigationItem
        href="https://example.com/saved"
        icon={<MdSymbol>bookmarks</MdSymbol>}
        aria-disabled
        onClick={activate}
        onAuxClick={activate}
      >
        Saved
      </ExternalLinkNavigationItem>
    </NavigationRail>,
  );
  const calendar = page.getByRole("link", { name: "Calendar" });
  const saved = page.getByRole("link", { name: "Saved" });
  await expect.element(calendar).not.toHaveAttribute("href");
  await expect.element(saved).not.toHaveAttribute("href");
  await userEvent.tab();
  await expect.element(saved).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await calendar.click({ force: true });
  await saved.click({ button: "middle", force: true });
  expect(activate).not.toHaveBeenCalled();
});

test("router destinations navigate and update the current page without local selection state", async () => {
  using triggerHaptic = vi.spyOn(WebHaptics.prototype, "trigger").mockResolvedValue();
  using start = vi.spyOn(AudioBufferSourceNode.prototype, "start");
  const rootRoute = createRootRoute({
    component: () => (
      <NavigationRail aria-label="Primary">
        <InternalLinkNavigationItem
          to="/{-$tab}"
          hash=""
          activeOptions={{ includeHash: true }}
          icon={<MdSymbol>calendar_month</MdSymbol>}
        >
          Calendar
        </InternalLinkNavigationItem>
        <InternalLinkNavigationItem
          to="/{-$tab}"
          hash="saved"
          activeOptions={{ includeHash: true }}
          icon={<MdSymbol>bookmarks</MdSymbol>}
        >
          Saved
        </InternalLinkNavigationItem>
        <InternalLinkNavigationItem
          to="/{-$tab}"
          hash="cancelled"
          icon={<MdSymbol>archive</MdSymbol>}
          onClick={(event) => event.preventDefault()}
        >
          Cancelled
        </InternalLinkNavigationItem>
      </NavigationRail>
    ),
  });
  const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: "/" });
  const routeTree = rootRoute.addChildren([indexRoute]);
  const history = createMemoryHistory({ initialEntries: ["/"] });
  const router = createRouter({ routeTree, history });
  await router.load();
  await page.render(
    <SoundContext value={{ sound: true, setSound: () => {} }}>
      <RouterProvider router={router} />
    </SoundContext>,
  );
  const calendar = page.getByRole("link", { name: "Calendar" });
  const saved = page.getByRole("link", { name: "Saved" });
  await expect.element(calendar).toHaveAttribute("aria-current", "page");
  await calendar.click();
  await page.getByRole("link", { name: "Cancelled" }).click();
  expect(triggerHaptic).not.toHaveBeenCalled();
  expect(start).not.toHaveBeenCalled();

  await userEvent.tab({ shift: true });
  await expect.element(saved).toHaveFocus();
  await userEvent.keyboard("{Enter}");
  await expect.poll(() => router.state.location.hash).toBe("saved");
  await vi.waitFor(() => {
    expect(start).toHaveBeenCalledTimes(1);
  });
  expect(triggerHaptic).toHaveBeenCalledExactlyOnceWith("selection");
  await expect.element(saved).toHaveAttribute("aria-current", "page");
  await expect.element(calendar).not.toHaveAttribute("aria-current");
});
