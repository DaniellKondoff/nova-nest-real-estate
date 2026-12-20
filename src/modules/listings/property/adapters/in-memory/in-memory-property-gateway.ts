import type { PropertyGateway } from "@/modules/listings/property/application";
import type { PropertyDraft } from "@/modules/listings/property/domain";
import { ListingError } from "@/modules/listings/shared/domain";

/** Properties for tests, without a server. It stores drafts as they come, but refuses one without a category. */
export function createInMemoryPropertyGateway(stored: Record<number, PropertyDraft> = {}) {
  const properties = new Map(Object.entries(stored).map(([id, draft]) => [Number(id), draft]));
  let nextId = Math.max(0, ...properties.keys()) + 1;
  let failure: string | null = null;

  function check(draft: PropertyDraft) {
    if (failure !== null) {
      const message = failure;
      failure = null;
      throw new ListingError("unavailable", message);
    }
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
  };
  return {
    gateway,
    property: (id: number) => properties.get(id),
    count: () => properties.size,
    /** The server fails on the next call, with this message. */
    failNext: (message: string) => void (failure = message),
  };
}
