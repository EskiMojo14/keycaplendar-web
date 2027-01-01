import { tabs as exploreTabs } from "#/routes/(keysets)/(explore)/-copy";
import { icon as collectionIcon } from "#/routes/(keysets)/-components/collection-form/copy";
import { statusLabels } from "#/routes/(keysets)/keysets/-components/keyset-detail/copy";
import { adminList } from "#/routes/_signed-in/manage/-copy";
import { roleFilters, sortOptions } from "#/routes/_signed-in/manage/_admin/users/-copy";
import { tabs as mySetsTabs } from "#/routes/_signed-in/my-sets/-copy";
import {
  duration,
  shipping,
  tabs as statisticsTabs,
  timelines,
  vendors,
} from "#/routes/statistics/-copy";
import { headingLevels } from "#/shared/components/markdown/editor/formatting";
import { colorStyle, contrast, density, theme, view } from "#/shared/components/prefs/copy";
import { currencySymbols } from "#/shared/constants/currencies";

// This module loads outside the app, where the `content-collections` alias does not apply.
import { allUpdates } from "../config/.content-collections/generated";

const knownSymbols = [
  exploreTabs.tab,
  mySetsTabs.tab,
  statisticsTabs.tab,
  theme.options,
  contrast.options,
  colorStyle.options,
  density.options,
  view.options,
  roleFilters.roles,
  adminList.destinations,
  statusLabels,
  timelines.categories.options,
  timelines.months.views.options,
  timelines.breakdown.views.options,
  duration.measures.options,
  duration.breakdown.views.options,
  shipping.measures,
  shipping.months.views.options,
  vendors.views.options,
].flatMap((items) => Object.values<{ icon: string }>(items).map(({ icon }) => icon));

const sortSymbols = Object.values(sortOptions.options).flatMap(({ icon, order }) => [
  icon,
  ...Object.values(order).map((direction) => direction.icon),
]);

const headingSymbols = headingLevels.map((level) => `format_h${level}`);

export default [
  ...knownSymbols,
  ...sortSymbols,
  ...headingSymbols,
  ...Object.keys(collectionIcon.options),
  ...Object.values(currencySymbols),
  ...allUpdates.flatMap(({ image }) => ("icon" in image ? [image.icon] : [])),
];
