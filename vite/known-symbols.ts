import { tabs as exploreTabs } from "#/routes/(explore)/-copy";
import { roleFilters } from "#/routes/_signed-in/admin/users/-copy";
import { tabs as mySetsTabs } from "#/routes/_signed-in/my-sets/-copy";
import { tabs as statisticsTabs } from "#/routes/statistics/-copy";
import { contrast, density, theme } from "#/shared/components/prefs/copy";

const knownSymbols = [
  exploreTabs.tab,
  mySetsTabs.tab,
  statisticsTabs.tab,
  theme.options,
  contrast.options,
  density.options,
  roleFilters.roles,
].flatMap((items) => Object.values(items).map(({ icon }) => icon));

export default knownSymbols;
