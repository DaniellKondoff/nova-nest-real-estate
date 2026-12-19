import type { Category, CategoryDraft } from "@/modules/catalogue/categories/domain";
import { createHttpCatalogueGateway } from "@/modules/catalogue/shared/adapters/http";

export const categoryGateway = createHttpCatalogueGateway<Category, CategoryDraft, Partial<CategoryDraft>>({
  basePath: "/api/admin/categories",
  listKey: "categories",
});
