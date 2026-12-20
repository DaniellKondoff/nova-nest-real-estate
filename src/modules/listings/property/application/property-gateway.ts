import type { PropertyDraft } from "@/modules/listings/property/domain";

/**
 * The property record as the browser reaches it. A refused save rejects with a ListingError for the admin. For a
 * "validation" one its details are the PropertyFieldErrors.
 */
export interface PropertyGateway {
  create(draft: PropertyDraft): Promise<{ id: number }>;
  update(id: number, draft: PropertyDraft): Promise<void>;
}
