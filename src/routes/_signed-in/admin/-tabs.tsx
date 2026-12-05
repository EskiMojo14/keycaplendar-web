import { MdSymbol } from "#/shared/components/symbol";
import { InternalLinkTab, TabNav } from "#/shared/components/tabs";

import * as copy from "./-copy";

interface AdminTabsProps {
  panelId: string;
}

export function AdminTabs({ panelId }: AdminTabsProps) {
  return (
    <TabNav aria-label={copy.tabs.label} panelId={panelId} responsive>
      <InternalLinkTab to="/admin/users" icon={<MdSymbol>group</MdSymbol>}>
        {copy.tabs.users}
      </InternalLinkTab>
    </TabNav>
  );
}
