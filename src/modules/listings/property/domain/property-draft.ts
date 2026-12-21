import type { ListingStatus, OperationType, Property } from "./property";

/** A number field of the form that may stay empty: NaN when the admin emptied it, undefined when never touched. */
type DraftNumber = number | null | undefined;

/** A property while the admin edits it. It is also the body of the save request, where JSON turns NaN into null. */
export interface PropertyDraft {
  title_bg: string;
  title_en?: string | null;
  description_bg: string;
  description_en?: string | null;
  address_bg: string;
  price_eur: number;
  price_bgn?: DraftNumber;
  operation_type: OperationType;
  status: ListingStatus;
  category_id: number;
  neighborhood_id: number;
  area_sqm?: DraftNumber;
  rooms?: DraftNumber;
  bedrooms?: DraftNumber;
  bathrooms?: DraftNumber;
  floor?: DraftNumber;
  total_floors?: DraftNumber;
  year_built?: DraftNumber;
  latitude?: DraftNumber;
  longitude?: DraftNumber;
  /** Ids of the chosen features. */
  features?: number[];
}

export const EMPTY_PROPERTY_DRAFT: Partial<PropertyDraft> = {
  operation_type: "sale",
  status: "available",
  features: [],
};

/** The form's values for a stored property. Only a missing number is an empty field: 0 is the ground floor. */
export const propertyToDraft = (property: Property, featureIds: number[]): Partial<PropertyDraft> => ({
  title_bg: property.title_bg,
  title_en: property.title_en || "",
  description_bg: property.description_bg || "",
  description_en: property.description_en || "",
  address_bg: property.address_bg || "",
  price_eur: property.price_eur ?? undefined,
  price_bgn: property.price_bgn ?? undefined,
  operation_type: property.operation_type,
  status: property.status,
  category_id: property.category_id,
  neighborhood_id: property.neighborhood_id,
  area_sqm: property.area_sqm ?? undefined,
  rooms: property.rooms ?? undefined,
  bedrooms: property.bedrooms ?? undefined,
  bathrooms: property.bathrooms ?? undefined,
  floor: property.floor ?? undefined,
  total_floors: property.total_floors ?? undefined,
  year_built: property.year_built ?? undefined,
  latitude: property.latitude ?? undefined,
  longitude: property.longitude ?? undefined,
  features: featureIds,
});
