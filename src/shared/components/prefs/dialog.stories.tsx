import { useState } from "react";
import { Provider } from "react-redux";
import { screen } from "storybook/test";

import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";

import * as copy from "./copy";
import { PreferencesDialog } from "./dialog";

import "./dialog.css";

const meta = preview.meta({
  title: "Features/Preferences/Dialog",
  component: PreferencesDialog,
  args: { open: true, onClose: () => undefined },
  parameters: { controls: { disable: true }, layout: "fullscreen" },
  decorators: [
    (Story) => {
      const [store] = useState(makeStore);
      return (
        <Provider store={store}>
          <Story />
        </Provider>
      );
    },
  ],
});

/** Choices change the Storybook toolbar's settings. */
export const Appearance = meta.story({});

export const General = meta.story({
  play: async ({ userEvent }) => {
    await userEvent.click(await screen.findByRole("tab", { name: copy.general }));
  },
});
