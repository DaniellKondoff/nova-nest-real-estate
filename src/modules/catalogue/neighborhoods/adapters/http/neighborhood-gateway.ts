import type { Neighborhood, NeighborhoodBody } from "@/modules/catalogue/neighborhoods/domain";
import { createHttpCatalogueGateway } from "@/modules/catalogue/shared/adapters/http";

export const neighborhoodGateway = createHttpCatalogueGateway<
  Neighborhood,
  NeighborhoodBody,
  Partial<NeighborhoodBody>
>({
  basePath: "/api/admin/neighborhoods",
  listKey: "neighborhoods",
});
