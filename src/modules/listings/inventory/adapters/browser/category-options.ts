import { getAllPropertyCategories } from "@/lib/queries/categories";
import type { CategoryOptions } from "@/modules/listings/inventory/application";

/** The categories in use, as the property form offers them too. */
export const categoryOptions: CategoryOptions = {
  async list() {
    const categories = await getAllPropertyCategories();
    return categories.map(({ id, name_bg }) => ({ id, name: name_bg }));
  },
};
