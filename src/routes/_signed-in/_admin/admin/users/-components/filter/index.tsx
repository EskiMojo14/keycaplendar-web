import { getRouteApi } from "@tanstack/react-router";
import { useOptimistic, useTransition } from "react";
import bem from "react-bem-helper";

import { roleSchema, type Role } from "#/routes/_signed-in/_admin/admin/users/-constants";
import * as copy from "#/routes/_signed-in/_admin/admin/users/-copy";
import { FilterChip } from "#/shared/components/chip";
import { MdSymbol } from "#/shared/components/symbol";

const routeApi = getRouteApi("/_signed-in/_admin/admin/users/");

const filterBem = bem("users-filter");

function toggleFilter(filter: Set<Role> = new Set(), role: Role) {
  if (filter.has(role)) {
    const filtered = new Set(filter);
    filtered.delete(role);
    return filtered.size ? filtered : undefined;
  }
  return new Set([...filter, role]);
}

interface RoleFilterChipsProps {
  selected?: ReadonlySet<Role>;
  onToggle: (role: Role) => void;
}

export function RoleFilterChips({ selected, onToggle }: RoleFilterChipsProps) {
  return (
    <fieldset aria-label={copy.roleFilters.label} {...filterBem()}>
      {roleSchema.options.map((role) => (
        <FilterChip
          key={role}
          icon={<MdSymbol>{copy.roleFilters.roles[role].icon}</MdSymbol>}
          selected={selected?.has(role) ?? false}
          onClick={() => onToggle(role)}
        >
          {copy.roleFilters.roles[role].label}
        </FilterChip>
      ))}
    </fieldset>
  );
}

export function UsersFilter() {
  const { filter } = routeApi.useSearch();
  const navigate = routeApi.useNavigate();
  const [, startTransition] = useTransition();
  const [optimisticFilter, toggleOptimisticFilter] = useOptimistic(filter, (state, role: Role) =>
    toggleFilter(state, role),
  );
  return (
    <RoleFilterChips
      selected={optimisticFilter}
      onToggle={(role) =>
        startTransition(async () => {
          toggleOptimisticFilter(role);
          try {
            await navigate({
              search: ({ filter: currentFilter, ...previous }) => ({
                ...previous,
                filter: toggleFilter(currentFilter, role),
              }),
              replace: true,
              resetScroll: false,
              viewTransition: { types: ["admin-users-list"] },
            });
          } catch (error) {
            console.error("Could not update the filter.", error);
          }
        })
      }
    />
  );
}
