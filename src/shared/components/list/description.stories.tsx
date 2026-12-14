import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { DescriptionList, DescriptionListItem } from "./description";

const meta = preview.meta({
  title: "Components/List/Description list",
  component: DescriptionList,
  args: { variant: "segmented" },
  argTypes: {
    children: { table: { disable: true } },
    variant: { control: "select", options: ["standard", "segmented"] },
  },
  render: ({ variant }) => (
    <DescriptionList variant={variant} style={{ width: "min(400px, 90vw)" }}>
      <DescriptionListItem term="Manufacturer" leading={<MdSymbol>factory</MdSymbol>}>
        GMK
      </DescriptionListItem>
      <DescriptionListItem term="Material" leading={<MdSymbol>category</MdSymbol>}>
        ABS
      </DescriptionListItem>
      <DescriptionListItem term="Sculpt">Cherry</DescriptionListItem>
    </DescriptionList>
  ),
});

export const Segmented = meta.story({});

export const Standard = meta.story({ args: { variant: "standard" } });

export const LongContent = meta.story({
  render: ({ variant }) => (
    <DescriptionList variant={variant} style={{ width: "min(320px, 90vw)" }}>
      <DescriptionListItem
        term="A longer specification name"
        leading={<MdSymbol>category</MdSymbol>}
      >
        A longer value that wraps rather than being cut off
      </DescriptionListItem>
      <DescriptionListItem term="Material">ABS</DescriptionListItem>
    </DescriptionList>
  ),
});
