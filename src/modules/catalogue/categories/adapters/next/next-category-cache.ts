import { revalidateTag } from "next/cache";
import type { PublicCache } from "@/modules/catalogue/shared/application/ports.server";

/** Refreshes the public pages that read the categories through the "categories" tag. */
export const nextCategoryCache: PublicCache = {
  invalidate() {
    revalidateTag("categories");
  },
};
