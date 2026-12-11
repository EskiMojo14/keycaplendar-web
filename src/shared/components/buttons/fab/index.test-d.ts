import { expectTypeOf, test } from "vite-plus/test";

import type {
  InternalLinkIconButton,
  IconButtonProps,
  ExternalLinkIconButtonProps,
} from "#/shared/components/buttons/icon-button";

import type { ExternalLinkFabProps, FabProps, InternalLinkFab } from ".";

test("icon controls require an explicit name or a plain tooltip used as their label", () => {
  type TooltipNamedControl = { icon: null; tooltip: string; tooltipAsLabel: true };
  expectTypeOf<TooltipNamedControl>().toExtend<IconButtonProps>();
  expectTypeOf<TooltipNamedControl>().toExtend<ExternalLinkIconButtonProps>();
  expectTypeOf<TooltipNamedControl>().toExtend<Parameters<typeof InternalLinkIconButton>[0]>();
  expectTypeOf<TooltipNamedControl>().toExtend<FabProps>();
  expectTypeOf<TooltipNamedControl>().toExtend<ExternalLinkFabProps>();
  expectTypeOf<TooltipNamedControl>().toExtend<Parameters<typeof InternalLinkFab>[0]>();
  expectTypeOf<{ icon: null }>().not.toExtend<Parameters<typeof InternalLinkFab>[0]>();
  expectTypeOf<{ icon: null }>().not.toExtend<IconButtonProps>();
  expectTypeOf<{ icon: null; tooltip: string }>().not.toExtend<IconButtonProps>();
  expectTypeOf<{ icon: null; tooltipAsLabel: true }>().not.toExtend<IconButtonProps>();
  expectTypeOf<{
    icon: null;
    tooltip: { supporting: string };
    tooltipAsLabel: true;
  }>().not.toExtend<IconButtonProps>();
});
