import type { Feature, FeatureDraft } from "@/modules/catalogue/features/domain";
import { createHttpCatalogueGateway } from "@/modules/catalogue/shared/adapters/http";

export const featureGateway = createHttpCatalogueGateway<Feature, FeatureDraft, Partial<FeatureDraft>>({
  basePath: "/api/admin/features",
  listKey: "features",
});
