import { tabs as exploreTabs } from "#/routes/(keysets)/(explore)/-copy";
import { roleFilters, sortOptions } from "#/routes/_signed-in/_admin/admin/users/-copy";
import { tabs as mySetsTabs } from "#/routes/_signed-in/my-sets/-copy";
import { tabs as statisticsTabs } from "#/routes/statistics/-copy";
import { contrast, density, theme, view } from "#/shared/components/prefs/copy";

const knownSymbols = [
  exploreTabs.tab,
  mySetsTabs.tab,
  statisticsTabs.tab,
  theme.options,
  contrast.options,
  density.options,
  view.options,
  roleFilters.roles,
].flatMap((items) => Object.values(items).map(({ icon }) => icon));

const sortSymbols = Object.values(sortOptions.options).flatMap(({ icon, order }) => [
  icon,
  ...Object.values(order).map((direction) => direction.icon),
]);

export default [...knownSymbols, ...sortSymbols];
