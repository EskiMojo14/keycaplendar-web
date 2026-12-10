import { useState } from "react";
import { expect, fn } from "storybook/test";

import type { Role } from "#/routes/_signed-in/_admin/admin/users/-constants";
import preview from "#storybook/preview";

import { RoleFilterChips } from ".";

import "./index.css";

const meta = preview.meta({
  title: "Features/Admin/User/Role filters",
  component: RoleFilterChips,
  args: { onToggle: fn() },
  parameters: { controls: { disable: true } },
  render: function ControlledFilters(args) {
    const [selected, setSelected] = useState<Set<Role>>(new Set());
    return (
      <RoleFilterChips
        {...args}
        selected={selected}
        onToggle={(role) => {
          setSelected((previous) => {
            const next = new Set(previous);
            if (next.has(role)) next.delete(role);
            else next.add(role);
            return next;
          });
          args.onToggle(role);
        }}
      />
    );
  },
});

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const editor = canvas.getByRole("button", { name: "Editor" });
    await userEvent.click(editor);
    await expect(editor).toHaveAttribute("aria-pressed", "true");
    await expect(args.onToggle).toHaveBeenCalledWith("editor");
  },
});

export const Narrow = Default.extend({
  decorators: [
    (Story) => (
      <div style={{ inlineSize: 220 }}>
        <Story />
      </div>
    ),
  ],
});
