import { getRouteApi, useNavigate } from "@tanstack/react-router";
import { useOptimistic, useTransition } from "react";
import BEMHelper from "react-bem-helper";

import * as copy from "#/routes/_signed-in/manage/review/-copy";
import {
  reviewSubjectKinds,
  type ReviewSubjectKind,
} from "#/routes/_signed-in/manage/review/-query";
import { reviewFilterTransitionType } from "#/routes/_signed-in/manage/review/-transitions";
import { FilterChip } from "#/shared/components/chip";
import { MdSymbol } from "#/shared/components/symbol";

const routeApi = getRouteApi("/_signed-in/manage/review");
const bem = BEMHelper("review-type-filters");

const icons = {
  keyset: <MdSymbol canFill={false}>keyboard_keys</MdSymbol>,
  vendor: <MdSymbol>storefront</MdSymbol>,
  designer: <MdSymbol>person</MdSymbol>,
} satisfies Record<ReviewSubjectKind, unknown>;

function toggleType(types: ReadonlyArray<ReviewSubjectKind> = [], type: ReviewSubjectKind) {
  const next = types.includes(type)
    ? types.filter((current) => current !== type)
    : reviewSubjectKinds.filter((kind) => kind === type || types.includes(kind));
  return next.length ? next : undefined;
}

export interface ReviewTypeFilterChipsProps {
  selected?: ReadonlyArray<ReviewSubjectKind>;
  onToggle: (type: ReviewSubjectKind) => void;
}

export function ReviewTypeFilterChips({ selected = [], onToggle }: ReviewTypeFilterChipsProps) {
  return (
    <fieldset aria-label={copy.typeFilters.label} {...bem()}>
      {reviewSubjectKinds.map((type) => (
        <FilterChip
          key={type}
          icon={icons[type]}
          selected={selected.includes(type)}
          onClick={() => onToggle(type)}
        >
          {copy.typeFilters.types[type]}
        </FilterChip>
      ))}
    </fieldset>
  );
}

/** Filters the review queue by subject type, keeping the open item. */
export function ReviewTypeFilters() {
  const { types } = routeApi.useSearch();
  // Navigate from the current location, so the open item stays open.
  const navigate = useNavigate();
  const [, startTransition] = useTransition();
  const [optimisticTypes, toggleOptimisticType] = useOptimistic(
    types,
    (state, type: ReviewSubjectKind) => toggleType(state, type),
  );
  return (
    <ReviewTypeFilterChips
      selected={optimisticTypes}
      onToggle={(type) =>
        startTransition(async () => {
          toggleOptimisticType(type);
          try {
            await navigate({
              to: ".",
              search: (previous: { types?: ReadonlyArray<ReviewSubjectKind> }) => ({
                ...previous,
                types: toggleType(previous.types, type),
              }),
              replace: true,
              resetScroll: false,
              viewTransition: { types: [reviewFilterTransitionType] },
            });
          } catch (error) {
            console.error("Could not update the review filter.", error);
          }
        })
      }
    />
  );
}
