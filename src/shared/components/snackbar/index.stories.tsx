import { useState } from "react";
import { Provider } from "react-redux";

import { Button } from "#/shared/components/buttons/button";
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
