import { createFileRoute, Outlet, stripSearchParams } from "@tanstack/react-router";
import * as v from "valibot";

import { MdSymbol } from "#/shared/components/symbol";
import { InternalLinkTab, TabNav, TabPanels } from "#/shared/components/tabs";

import * as copy from "./-copy";

const panelId = "data-management-content";
const searchSchema = v.object({
  query: v.optional(v.string()),
});

export const Route = createFileRoute("/_signed-in/manage/data")({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams({ query: undefined })] },
  staticData: { appBar: { tabs: <DataTabs /> } },
  component: DataLayout,
});

// oxlint-disable-next-line react/only-export-components
function DataTabs() {
  return (
    <TabNav aria-label={copy.tabsLabel} panelId={panelId} responsive>
      <InternalLinkTab
        to="/manage/data/profiles"
        icon={<MdSymbol canFill={false}>keyboard_keys</MdSymbol>}
      >
        {copy.tabs.profiles}
      </InternalLinkTab>
      <InternalLinkTab to="/manage/data/designers" icon={<MdSymbol>person</MdSymbol>}>
        {copy.tabs.designers}
      </InternalLinkTab>
      <InternalLinkTab to="/manage/data/vendors" icon={<MdSymbol>storefront</MdSymbol>}>
        {copy.tabs.vendors}
      </InternalLinkTab>
      <InternalLinkTab to="/manage/data/regions" icon={<MdSymbol canFill={false}>public</MdSymbol>}>
        {copy.tabs.regions}
      </InternalLinkTab>
      <InternalLinkTab
        to="/manage/data/materials"
        icon={<MdSymbol canFill={false}>texture</MdSymbol>}
      >
        {copy.tabs.materials}
      </InternalLinkTab>
      <InternalLinkTab to="/manage/data/manufacturers" icon={<MdSymbol>factory</MdSymbol>}>
        {copy.tabs.manufacturers}
      </InternalLinkTab>
      <InternalLinkTab to="/manage/data/colours" icon={<MdSymbol>palette</MdSymbol>}>
        {copy.tabs.colours}
      </InternalLinkTab>
    </TabNav>
  );
}

// oxlint-disable-next-line react/only-export-components
function DataLayout() {
  return (
    <TabPanels id={panelId}>
      <Outlet />
    </TabPanels>
  );
}
