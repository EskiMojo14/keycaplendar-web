import { tabs as exploreTabs } from "#/routes/(explore)/-copy";
import { roleFilters, sortOptions } from "#/routes/_signed-in/admin/users/-copy";
import { tabs as mySetsTabs } from "#/routes/_signed-in/my-sets/-copy";
import { tabs as statisticsTabs } from "#/routes/statistics/-copy";
import { statusAppearance as keysetStatuses } from "#/shared/components/keyset-card/constants";
import { contrast, density, theme } from "#/shared/components/prefs/copy";

const knownSymbols = [
  exploreTabs.tab,
  mySetsTabs.tab,
  statisticsTabs.tab,
  theme.options,
  contrast.options,
  density.options,
  roleFilters.roles,
  keysetStatuses,
].flatMap((items) => Object.values(items).map(({ icon }) => icon));

const sortSymbols = Object.values(sortOptions.options).flatMap(({ icon, order }) => [
  icon,
  ...Object.values(order).map((direction) => direction.icon),
]);

export default [...knownSymbols, ...sortSymbols];
