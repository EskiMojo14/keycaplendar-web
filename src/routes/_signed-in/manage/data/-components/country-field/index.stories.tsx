import { useState } from "react";

import preview from "#storybook/preview";

import { CountryField } from ".";

import "#/routes/_signed-in/manage/data/-styles.css";

const meta = preview.meta({
  title: "Features/Manage/Data/Country field",
  component: CountryField,
  args: { value: "" },
  argTypes: { value: { control: false }, ref: { control: false } },
  render: function CountryFieldStory({ value: initialValue, ...args }) {
    const [value, setValue] = useState(initialValue);
    return (
      <CountryField
        {...args}
        value={value}
        onChange={(event) => setValue(event.currentTarget.value)}
      />
    );
  },
});

export const Empty = meta.story({});

export const WithFlag = meta.story({ args: { value: "GB" } });

export const Invalid = meta.story({
  args: { value: "GBR", error: "Enter a two-letter country code." },
});
