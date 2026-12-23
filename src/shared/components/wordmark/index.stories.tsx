import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { TopAppBar } from "#/shared/components/top-app-bar";
import preview from "#storybook/preview";

import { Wordmark } from ".";

const meta = preview.meta({
  title: "Components/Wordmark",
  component: Wordmark,
});

export const Default = meta.story({});

export const DetailAppBar = meta.story({
  parameters: { layout: "fullscreen" },
  render: () => (
    <TopAppBar
      title={<Wordmark />}
      navigation={
        <IconButton tooltip="Go back" color="standard" icon={<MdSymbol>arrow_back</MdSymbol>} />
      }
      actions={
        <>
          <IconButton tooltip="Preferences" color="standard" icon={<MdSymbol>settings</MdSymbol>} />
          <IconButton
            tooltip="Account"
            color="standard"
            icon={<MdSymbol>account_circle</MdSymbol>}
          />
        </>
      }
    />
  ),
});

export const NarrowAppBar = DetailAppBar.extend({
  decorators: [
    (Story) => (
      <div style={{ inlineSize: 280, maxInlineSize: "100%" }}>
        <Story />
      </div>
    ),
  ],
});
