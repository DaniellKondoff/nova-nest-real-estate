import { NextResponse } from "next/server";
import type { RemovalResult } from "@/modules/listings/inventory/application/removal-use-cases";
import { INVENTORY_MESSAGES } from "@/modules/listings/inventory/domain";
import { ListingError } from "@/modules/listings/shared/domain";

/** Reads `{ propertyIds }`. What isn't a number is left out. */
export function parseBulkIds(body: unknown): number[] {
  const { propertyIds } = body as { propertyIds?: unknown };
  if (!Array.isArray(propertyIds) || propertyIds.length === 0) {
    throw new ListingError("validation", INVENTORY_MESSAGES.noIds);
  }
  const ids = propertyIds.map((id) => parseInt(String(id))).filter((id) => !isNaN(id));
  if (ids.length === 0) throw new ListingError("validation", INVENTORY_MESSAGES.invalidIds);
  return ids;
}

/** The answer to a removal of several listings. It fails only when none could be deleted. */
export function bulkRemovalResponse({ requested, deleted }: RemovalResult): NextResponse {
  const failed = requested - deleted;
  if (deleted === 0) return NextResponse.json({ error: INVENTORY_MESSAGES.removeManyFailed, failed }, { status: 500 });
  return NextResponse.json(
    failed === 0
      ? { success: true, deleted, message: INVENTORY_MESSAGES.removedMany(deleted) }
      : { success: true, deleted, failed, message: INVENTORY_MESSAGES.removedSome(deleted, requested) }
  );
}
