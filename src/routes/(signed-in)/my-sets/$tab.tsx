import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import * as v from "valibot";

import { Button } from "#/shared/components/buttons/button";
import { MdSymbol } from "#/shared/components/symbol/index.tsx";
import { InternalLinkTab, TabNav, TabPanels } from "#/shared/components/tabs/index.tsx";
import { isSignedIn } from "#/shared/lib/auth";
import { createClient } from "#/shared/lib/supabase";
import { parseParams } from "#/utils/route";

import { tabsSchema } from "./-constants";
import * as copy from "./-copy";

const paramsSchema = v.object({
  tab: tabsSchema,
});
const panelId = "my-sets-tab-content";

export const Route = createFileRoute("/(signed-in)/my-sets/$tab")({
  params: {
    parse: parseParams(paramsSchema),
  },
  beforeLoad: async ({ params }) => {
    if (!(await isSignedIn())) {
      throw redirect({ to: "/sign-in", search: { tab: v.parse(tabsSchema, params.tab) } });
    }
  },
  staticData: {
    appBar: { title: "My Sets", tabs: <MySetsTabs />, actions: <SignOut /> },
  },
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function SignOut() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);

  async function signOut() {
    setPending(true);
    setError(false);
    try {
      const supabase = createClient();
      const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
      if (signOutError) throw signOutError;
      window.location.assign("/");
    } catch (signOutError) {
      console.error("Could not sign out.", signOutError);
      setError(true);
      setPending(false);
    }
  }

  return (
    <>
      {error && <span role="alert">Could not sign out. Please try again.</span>}
      <Button color="text" loading={pending} onClick={() => void signOut()}>
        Sign out
      </Button>
    </>
  );
}

// oxlint-disable-next-line react/only-export-components
function MySetsTabs() {
  return (
    <TabNav aria-label={copy.tabs.label} panelId={panelId} responsive>
      {tabsSchema.options.map((option) => (
        <InternalLinkTab
          key={option}
          to="/my-sets/$tab"
          params={{ tab: option }}
          icon={<MdSymbol>{copy.tabs.tab[option].icon}</MdSymbol>}
        >
          {copy.tabs.tab[option].label}
        </InternalLinkTab>
      ))}
    </TabNav>
  );
}

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const { tab } = Route.useParams();
  return <TabPanels id={panelId}>{tab}</TabPanels>;
}
