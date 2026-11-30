import { tabs as exploreTabs } from "#/routes/(explore)/-copy";
import { tabs as mySetsTabs } from "#/routes/_signed-in/my-sets/-copy";
import { tabs as statisticsTabs } from "#/routes/statistics/-copy";
import { contrast, density, theme } from "#/shared/components/prefs/copy";

const knownSymbols = [
  ...Object.values(exploreTabs.tab).map(({ icon }) => icon),
  ...Object.values(mySetsTabs.tab).map(({ icon }) => icon),
  ...Object.values(statisticsTabs.tab).map(({ icon }) => icon),
  ...Object.values(theme.options).map(({ icon }) => icon),
  ...Object.values(contrast.options).map(({ icon }) => icon),
  ...Object.values(density.options).map(({ icon }) => icon),
];

export default knownSymbols;
