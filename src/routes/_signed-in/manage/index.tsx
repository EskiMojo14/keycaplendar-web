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
  profiles: materialShape("Gem"),
  designers: materialShape("Puffy"),
  vendors: materialShape("Flower"),
  materials: materialShape("Clover4Leaf"),
  manufacturers: materialShape("Cookie6Sided"),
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
            to="/manage/profiles"
            icon={<MdSymbol>{copy.editorList.destinations.profiles.icon}</MdSymbol>}
            backdrop={backdrops.profiles}
            title={copy.editorList.destinations.profiles.title}
            description={copy.editorList.destinations.profiles.description}
          />
          <DestinationCard
            to="/manage/designers"
            icon={<MdSymbol>person</MdSymbol>}
            backdrop={backdrops.designers}
            title={copy.editorList.destinations.designers.title}
            description={copy.editorList.destinations.designers.description}
          />
          <DestinationCard
            to="/manage/vendors"
            icon={<MdSymbol>storefront</MdSymbol>}
            backdrop={backdrops.vendors}
            title={copy.editorList.destinations.vendors.title}
            description={copy.editorList.destinations.vendors.description}
          />
          <DestinationCard
            to="/manage/materials"
            icon={<MdSymbol>{copy.editorList.destinations.materials.icon}</MdSymbol>}
            backdrop={backdrops.materials}
            title={copy.editorList.destinations.materials.title}
            description={copy.editorList.destinations.materials.description}
          />
          <DestinationCard
            to="/manage/manufacturers"
            icon={<MdSymbol>factory</MdSymbol>}
            backdrop={backdrops.manufacturers}
            title={copy.editorList.destinations.manufacturers.title}
            description={copy.editorList.destinations.manufacturers.description}
          />
        </div>
      </section>
      {account.roles.has("admin") && (
        <section {...manageBem({ element: "section" })}>
          <h2 {...manageBem({ element: "heading" })}>{copy.adminList.title}</h2>
          <div {...manageBem({ element: "grid" })}>
            <DestinationCard
              to="/manage/users"
              icon={<MdSymbol>{copy.adminList.destinations.users.icon}</MdSymbol>}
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
