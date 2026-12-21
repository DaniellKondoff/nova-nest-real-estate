import type { PropertyGateway } from "@/modules/listings/property/application";
import type { PropertyDraft } from "@/modules/listings/property/domain";
import { ListingError } from "@/modules/listings/shared/domain";

/** Properties for tests, without a server. It stores drafts as they come, but refuses one without a category. */
export function createInMemoryPropertyGateway(stored: Record<number, PropertyDraft> = {}) {
  const properties = new Map(Object.entries(stored).map(([id, draft]) => [Number(id), draft]));
  let nextId = Math.max(0, ...properties.keys()) + 1;
  const failures = new Map<"save" | "remove", string>();

  function failIfPlanned(operation: "save" | "remove") {
    const message = failures.get(operation);
    failures.delete(operation);
    if (message !== undefined) throw new ListingError("unavailable", message);
  }

  function check(draft: PropertyDraft) {
    failIfPlanned("save");
    if (!draft.category_id) {
      throw new ListingError("validation", "Невалидни данни", { details: { category_id: "Изберете тип имот" } });
    }
  }

  const gateway: PropertyGateway = {
    async create(draft) {
      check(draft);
      const id = nextId++;
      properties.set(id, draft);
      return { id };
    },
    async update(id, draft) {
      check(draft);
      properties.set(id, draft);
    },
    async remove(id) {
      failIfPlanned("remove");
      properties.delete(id);
    },
  };
  return {
    gateway,
    property: (id: number) => properties.get(id),
    count: () => properties.size,
    /** The server fails on the next save (or removal), with this message. */
    failNext: (message: string, operation: "save" | "remove" = "save") => void failures.set(operation, message),
  };
}
