"use client";

import { neighborhoodGateway } from "@/modules/catalogue/neighborhoods/adapters/http";
import {
  EMPTY_NEIGHBORHOOD_DRAFT,
  neighborhoodToDraft,
  toNeighborhoodBody,
  validateNeighborhoodDraft,
  type Neighborhood,
  type NeighborhoodBody,
  type NeighborhoodDraft,
} from "@/modules/catalogue/neighborhoods/domain";
import type { CatalogueGateway } from "@/modules/catalogue/shared/application";
import { followName } from "@/modules/catalogue/shared/domain";
import { useCatalogueManager } from "@/modules/catalogue/shared/ui";

/** The Neighborhoods screen: the shared catalogue state, with the slug filled in from the English name. */
export function useNeighborhoodsManager(
  gateway: CatalogueGateway<Neighborhood, NeighborhoodBody, Partial<NeighborhoodBody>> = neighborhoodGateway
) {
  return useCatalogueManager<Neighborhood, NeighborhoodDraft, NeighborhoodBody, Partial<NeighborhoodBody>>({
    gateway,
    emptyDraft: EMPTY_NEIGHBORHOOD_DRAFT,
    toDraft: neighborhoodToDraft,
    onFieldChange: (draft, field, previous) =>
      field === "name_en" ? { ...draft, slug: followName(draft.slug, previous.name_en, draft.name_en) } : draft,
    validate: validateNeighborhoodDraft,
    toCreateBody: toNeighborhoodBody,
    toUpdateBody: toNeighborhoodBody,
    logLabel: "neighborhoods",
  });
}
