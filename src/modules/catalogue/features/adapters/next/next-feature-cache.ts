import type { PublicCache } from "@/modules/catalogue/shared/application/ports.server";

/**
 * Does nothing on purpose. Today a changed feature doesn't refresh the public pages; that is a known bug,
 * to be fixed after the refactoring (see docs/2-admin-managers-refactoring-plan.md).
 */
export const nextFeatureCache: PublicCache = {
  invalidate() {},
};
