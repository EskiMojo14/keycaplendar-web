import { useState } from "react";
import { Provider } from "react-redux";

import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";

import { CreateDataFab } from ".";

const meta = preview.meta({
  title: "Features/Manage/Data/Create button",
  component: CreateDataFab,
  args: { modal: "region", label: "Create region" },
  argTypes: { modal: { control: false } },
  render: function CreateDataFabStory(args) {
    const [store] = useState(makeStore);
    return (
      <Provider store={store}>
        <CreateDataFab {...args} />
      </Provider>
    );
  },
});

export const CreateButton = meta.story({});
