import { materialShape } from "@kyralabs/m3e-shapes";
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router";
import { createContext, useContext, useState, type ReactNode } from "react";

import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { DestinationCard } from ".";

import "./index.css";

const backdrop = materialShape("Puffy");
const StoryCardContext = createContext<ReactNode>(null);

function ManagePage() {
  const card = useContext(StoryCardContext);
  return <div style={{ inlineSize: "min(100%, 380px)" }}>{card}</div>;
}

function UsersPage() {
  return <h1>Users</h1>;
}

interface StoryRouterProps {
  children: ReactNode;
}

function StoryRouter({ children }: StoryRouterProps) {
  const [router] = useState(() => {
    const root = createRootRoute({ component: Outlet });
    const manage = createRoute({ getParentRoute: () => root, path: "/", component: ManagePage });
    const users = createRoute({
      getParentRoute: () => root,
      path: "/manage/users",
      component: UsersPage,
    });
    return createRouter({
      routeTree: root.addChildren([manage, users]),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    });
  });
  return (
    <StoryCardContext value={children}>
      <RouterProvider router={router} />
    </StoryCardContext>
  );
}

const meta = preview.meta({
  title: "Features/Manage/Destination card",
  component: DestinationCard,
  args: {
    to: "/manage/users",
    icon: <MdSymbol>manage_accounts</MdSymbol>,
    backdrop,
    title: "Users",
  },
  argTypes: {
    icon: { control: false },
    backdrop: { control: false },
    to: { control: false },
  },
  render: (args) => (
    <StoryRouter>
      <DestinationCard {...args} />
    </StoryRouter>
  ),
});

export const Default = meta.story({});

/** A description for a title that doesn't say where the card leads on its own. */
export const WithDescription = meta.story({
  args: {
    to: "/manage/review",
    icon: <MdSymbol>rate_review</MdSymbol>,
    title: "Review",
    description: "Check data that didn't carry over cleanly.",
  },
});
