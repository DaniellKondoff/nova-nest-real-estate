"use client";

import { useState } from "react";
import { featureGateway } from "@/modules/catalogue/features/adapters/http";
import {
  buildFeatureListView,
  DEFAULT_FEATURE_LIST_QUERY,
  isDefaultFeatureListQuery,
  type FeatureListQuery,
} from "@/modules/catalogue/features/application";
import {
  EMPTY_FEATURE_DRAFT,
  featureToDraft,
  validateFeatureDraft,
  type Feature,
  type FeatureDraft,
} from "@/modules/catalogue/features/domain";
import type { CatalogueGateway } from "@/modules/catalogue/shared/application";
import { useCatalogueManager } from "@/modules/catalogue/shared/ui";

/** The Features screen: the shared catalogue state plus the filter and sort of its toolbar. */
export function useFeaturesManager(
  gateway: CatalogueGateway<Feature, FeatureDraft, Partial<FeatureDraft>> = featureGateway
) {
  const manager = useCatalogueManager<Feature, FeatureDraft, FeatureDraft, Partial<FeatureDraft>>({
    gateway,
    emptyDraft: EMPTY_FEATURE_DRAFT,
    toDraft: featureToDraft,
    validate: validateFeatureDraft,
    toCreateBody: (draft) => draft,
    toUpdateBody: (draft) => draft,
    toggleActive: (feature) => ({ is_active: !feature.is_active }),
    logLabel: "features",
  });
  const [query, setQuery] = useState<FeatureListQuery>(DEFAULT_FEATURE_LIST_QUERY);

  return {
    ...manager,
    list: buildFeatureListView(manager.items, query),
    query,
    changeQuery: (change: Partial<FeatureListQuery>) => setQuery((current) => ({ ...current, ...change })),
    resetQuery: () => setQuery(DEFAULT_FEATURE_LIST_QUERY),
    isDefaultQuery: isDefaultFeatureListQuery(query),
  };
}
