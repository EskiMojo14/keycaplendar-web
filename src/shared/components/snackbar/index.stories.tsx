import { useState } from "react";
import { Provider } from "react-redux";
import { expect, waitFor } from "storybook/test";

import { Button } from "#/shared/components/buttons/button";
import {
  ExternalLinkNavigationItem,
  NavigationRail,
  NavigationRailLayout,
} from "#/shared/components/navigation-rail";
import { MdSymbol } from "#/shared/components/symbol";
import { showSnackbar } from "#/shared/lib/snackbar";
import { makeStore } from "#/shared/store";
import { useAppDispatch } from "#/shared/store/hooks";
import preview from "#storybook/preview";

import { SnackbarHost } from "./index";

function SnackbarDemo() {
  const dispatch = useAppDispatch();

  return (
    <>
      <Button onClick={() => dispatch(showSnackbar("Changes saved."))}>Show snackbar</Button>{" "}
      <Button
        onClick={() =>
          dispatch(
            showSnackbar({
              message: "Item removed.",
              action: { label: "Undo", onClick: () => dispatch(showSnackbar("Item restored.")) },
            }),
          )
        }
      >
        Show action
      </Button>{" "}
      <Button
        onClick={() =>
          dispatch(
            showSnackbar({
              message:
                "Your changes have been saved. They will be available on your other devices when you reconnect.",
              duration: null,
            }),
          )
        }
      >
        Show long message
      </Button>{" "}
      <Button
        onClick={() =>
          dispatch(
            showSnackbar({
              message: "Couldn't save changes.",
              showCloseButton: true,
              sound: "error",
            }),
          )
        }
      >
        Show error
      </Button>
      <SnackbarHost />
    </>
  );
}

function StoreDemo() {
  const [store] = useState(makeStore);
  return (
    <Provider store={store}>
      <SnackbarDemo />
    </Provider>
  );
}

const meta = preview.meta({
  title: "Components/Snackbar",
  component: SnackbarHost,
  parameters: {
    layout: "fullscreen",
    controls: { disable: true },
    docs: {
      description: {
        component:
          "Queued MD3 snackbars show short, noncritical updates and play a notification or error sound when shown. Action messages remain until dismissed; timed messages pause while focused, hovered, hidden, or blocked by a modal dialog.",
      },
    },
  },
});

export const Default = meta.story({ render: () => <StoreDemo /> });

function LongActionDemo() {
  const dispatch = useAppDispatch();

  return (
    <NavigationRailLayout
      navigation={
        <NavigationRail aria-label="Primary">
          <ExternalLinkNavigationItem href="#explore" icon={<MdSymbol>explore</MdSymbol>}>
            Explore
          </ExternalLinkNavigationItem>
          <ExternalLinkNavigationItem href="#search" icon={<MdSymbol>search</MdSymbol>}>
            Search
          </ExternalLinkNavigationItem>
          <ExternalLinkNavigationItem href="#statistics" icon={<MdSymbol>bar_chart</MdSymbol>}>
            Statistics
          </ExternalLinkNavigationItem>
        </NavigationRail>
      }
    >
      <Button
        onClick={() =>
          dispatch(
            showSnackbar({
              message:
                "Your changes have been saved. They will be available on your other devices when you reconnect. ".repeat(
                  5,
                ),
              action: {
                label: "Undo the latest change to this item",
                onClick: () => dispatch(showSnackbar("Change undone.")),
              },
            }),
          )
        }
      >
        Show long action
      </Button>
      <SnackbarHost />
    </NavigationRailLayout>
  );
}

function LongActionStory() {
  const [store] = useState(makeStore);
  return (
    <Provider store={store}>
      <LongActionDemo />
    </Provider>
  );
}

export const LongAction = meta.story({
  render: () => <LongActionStory />,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Show long action" }));
    await waitFor(() =>
      expect(
        canvas.getByRole("button", { name: "Undo the latest change to this item" }),
      ).toBeVisible(),
    );
  },
});
