import { CatalogueError } from "@/modules/catalogue/shared/domain";

/** Reads the id from the route. Like today, text after the number is ignored: "12abc" is 12. */
export function parseId(id: string, invalidMessage: string): number {
  const parsed = parseInt(id);
  if (isNaN(parsed)) throw new CatalogueError("validation", invalidMessage);
  return parsed;
}
