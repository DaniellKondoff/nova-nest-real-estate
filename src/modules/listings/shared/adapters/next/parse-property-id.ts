import { ListingError } from "@/modules/listings/shared/domain";

/** Reads the property id from the route. Text after the number is ignored: "12abc" is 12. */
export function parsePropertyId(id: string): number {
  const parsed = parseInt(id);
  if (isNaN(parsed)) throw new ListingError("validation", "Невалиден ID на имот");
  return parsed;
}
