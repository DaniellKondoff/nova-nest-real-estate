import { NextResponse } from "next/server";
import type { RemovalResult } from "@/modules/listings/inventory/application/removal-use-cases";
import { INVENTORY_MESSAGES, removalMessage } from "@/modules/listings/inventory/domain";
import { ListingError } from "@/modules/listings/shared/domain";

const isId = (id: unknown): boolean => (typeof id === "number" || typeof id === "string") && /^[1-9]\d*$/.test(String(id));

/** Reads `{ propertyIds }`: numbers, also written as text. One that is neither refuses the whole request. */
export function parseBulkIds(body: unknown): number[] {
  const { propertyIds } = body as { propertyIds?: unknown };
  if (!Array.isArray(propertyIds) || propertyIds.length === 0) {
    throw new ListingError("validation", INVENTORY_MESSAGES.noIds);
  }
  if (!propertyIds.every(isId)) throw new ListingError("validation", INVENTORY_MESSAGES.invalidIds);
  return propertyIds.map(Number);
}

/** The answer to a removal of several listings. It fails only when none could be deleted. */
export function bulkRemovalResponse(result: RemovalResult): NextResponse {
  const { deleted, notFound, failed } = result;
  if (deleted > 0) return NextResponse.json({ success: true, deleted, notFound, failed, message: removalMessage(result) });
  return failed > 0
    ? NextResponse.json({ error: INVENTORY_MESSAGES.removeManyFailed, notFound, failed }, { status: 500 })
    : NextResponse.json({ error: INVENTORY_MESSAGES.noneFound, notFound, failed }, { status: 404 });
}
