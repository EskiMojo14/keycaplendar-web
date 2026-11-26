import { tabs as exploreTabs } from "#/routes/(explore)/-copy";
import { tabs as mySetsTabs } from "#/routes/(signed-in)/my-sets/-copy";
import { tabs as statisticsTabs } from "#/routes/statistics/-copy";

const routeSymbols = [
  ...Object.values(exploreTabs.tab).map(({ icon }) => icon),
  ...Object.values(mySetsTabs.tab).map(({ icon }) => icon),
  ...Object.values(statisticsTabs.tab).map(({ icon }) => icon),
];

export default [
  ...routeSymbols,
  "format_bold",
  "format_italic",
  "format_underlined",
  "shopping_bag",
  "inventory_2",
];
