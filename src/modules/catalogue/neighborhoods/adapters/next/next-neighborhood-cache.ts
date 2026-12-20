import { revalidateTag } from "next/cache";
import type { PublicCache } from "@/modules/catalogue/shared/application/ports.server";

/** Refreshes the public pages that read the neighborhoods through the "neighborhoods" tag. */
export const nextNeighborhoodCache: PublicCache = {
  invalidate() {
    revalidateTag("neighborhoods");
  },
};
