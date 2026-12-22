import { materialShape } from "@kyralabs/m3e-shapes";
import { createFileRoute } from "@tanstack/react-router";
import BEMHelper from "react-bem-helper";

import { DestinationCard } from "#/routes/_signed-in/manage/-components/destination-card";
import { MdSymbol } from "#/shared/components/symbol";
import { pageMetadata } from "#/shared/lib/metadata";

import * as copy from "./-copy";

import routeStyles from "./index.css?url";

const manageBem = BEMHelper("manage-destinations");
const backdrops = {
  data: materialShape("Gem"),
  review: materialShape("Bun"),
  users: materialShape("Oval"),
};

export const Route = createFileRoute("/_signed-in/manage/")({
  staticData: {
    appBar: {
      title: copy.title,
    },
  },
  head: () => {
    const metadata = pageMetadata({
      title: copy.title,
      description: copy.description,
      noIndex: true,
    });
    return {
      ...metadata,
      links: [...metadata.links, { rel: "stylesheet", href: routeStyles }],
    };
  },
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const { account } = Route.useRouteContext();
  return (
    <div {...manageBem()}>
      <section {...manageBem({ element: "section" })}>
        <h2 {...manageBem({ element: "heading" })}>{copy.editorList.title}</h2>
        <div {...manageBem({ element: "grid" })}>
          <DestinationCard
            to="/manage/data"
            icon={<MdSymbol>database</MdSymbol>}
            backdrop={backdrops.data}
            title={copy.editorList.destinations.data.title}
            description={copy.editorList.destinations.data.description}
          />
          <DestinationCard
            to="/manage/review"
            icon={<MdSymbol>rate_review</MdSymbol>}
            backdrop={backdrops.review}
            title={copy.editorList.destinations.review.title}
            description={copy.editorList.destinations.review.description}
          />
        </div>
      </section>
      {account.roles.has("admin") && (
        <section {...manageBem({ element: "section" })}>
          <h2 {...manageBem({ element: "heading" })}>{copy.adminList.title}</h2>
          <div {...manageBem({ element: "grid" })}>
            <DestinationCard
              to="/manage/users"
              icon={<MdSymbol registered>{copy.adminList.destinations.users.icon}</MdSymbol>}
              backdrop={backdrops.users}
              title={copy.adminList.destinations.users.title}
              description={copy.adminList.destinations.users.description}
            />
          </div>
        </section>
      )}
    </div>
  );
}
