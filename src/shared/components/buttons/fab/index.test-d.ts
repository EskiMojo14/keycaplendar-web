import { expectTypeOf, test } from "vite-plus/test";

import type {
  InternalLinkIconButton,
  IconButtonProps,
  ExternalLinkIconButtonProps,
} from "#/shared/components/buttons/icon-button";

import type { ExternalLinkFabProps, FabProps, InternalLinkFab } from ".";

test("icon controls require a plain tooltip", () => {
  type TooltipNamedControl = { icon: null; tooltip: string };
  expectTypeOf<TooltipNamedControl>().toExtend<IconButtonProps>();
  expectTypeOf<TooltipNamedControl>().toExtend<ExternalLinkIconButtonProps>();
  expectTypeOf<TooltipNamedControl>().toExtend<Parameters<typeof InternalLinkIconButton>[0]>();
  expectTypeOf<TooltipNamedControl>().toExtend<FabProps>();
  expectTypeOf<TooltipNamedControl>().toExtend<ExternalLinkFabProps>();
  expectTypeOf<TooltipNamedControl>().toExtend<Parameters<typeof InternalLinkFab>[0]>();
  expectTypeOf<{ icon: null }>().not.toExtend<Parameters<typeof InternalLinkFab>[0]>();
  expectTypeOf<{ icon: null }>().not.toExtend<IconButtonProps>();
  expectTypeOf<{ icon: null; "aria-label": string }>().not.toExtend<IconButtonProps>();
  expectTypeOf<{ icon: null; tooltip: { supporting: string } }>().not.toExtend<IconButtonProps>();
  expectTypeOf<{ icon: null }>().not.toExtend<Parameters<typeof InternalLinkIconButton>[0]>();
  expectTypeOf<{ icon: null; tooltip: { supporting: string } }>().not.toExtend<
    Parameters<typeof InternalLinkIconButton>[0]
  >();
  expectTypeOf<{ icon: null; tooltip: { supporting: string } }>().not.toExtend<
    Parameters<typeof InternalLinkFab>[0]
  >();
});
