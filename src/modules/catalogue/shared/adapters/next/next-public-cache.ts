import { revalidateTag } from "next/cache";
import { revalidatePublicPages } from "@/lib/revalidate";
import type { PublicCache } from "@/modules/catalogue/shared/application/ports.server";

/**
 * Refreshes everything public that shows a kind of term: the data cached under its tag, and the pages
 * themselves, because listing, landing and neighborhood pages are stored as finished HTML.
 */
export const createNextPublicCache = (tag: string): PublicCache => ({
  invalidate() {
    revalidateTag(tag);
    revalidatePublicPages();
  },
});
