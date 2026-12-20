"use client";

import { neighborhoodGateway } from "@/modules/catalogue/neighborhoods/adapters/http";
import {
  EMPTY_NEIGHBORHOOD_DRAFT,
  neighborhoodToDraft,
  suggestNeighborhoodSlug,
  toNeighborhoodBody,
  validateNeighborhoodDraft,
  type Neighborhood,
  type NeighborhoodBody,
  type NeighborhoodDraft,
} from "@/modules/catalogue/neighborhoods/domain";
import type { CatalogueGateway } from "@/modules/catalogue/shared/application";
import { useCatalogueManager } from "@/modules/catalogue/shared/ui";

/** The Neighborhoods screen: the shared catalogue state, with the slug filled in from the English name. */
export function useNeighborhoodsManager(
  gateway: CatalogueGateway<Neighborhood, NeighborhoodBody, Partial<NeighborhoodBody>> = neighborhoodGateway
) {
  return useCatalogueManager<Neighborhood, NeighborhoodDraft, NeighborhoodBody, Partial<NeighborhoodBody>>({
    gateway,
    emptyDraft: EMPTY_NEIGHBORHOOD_DRAFT,
    toDraft: neighborhoodToDraft,
    // Today's behaviour: every change of the English name replaces the slug, also one typed by hand or already stored.
    onFieldChange: (draft, field) =>
      field === "name_en" ? { ...draft, slug: suggestNeighborhoodSlug(draft.name_en) } : draft,
    validate: validateNeighborhoodDraft,
    toCreateBody: toNeighborhoodBody,
    toUpdateBody: toNeighborhoodBody,
    logLabel: "neighborhoods",
  });
}
