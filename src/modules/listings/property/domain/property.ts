import type { ListingStatus } from "@/modules/listings/shared/domain";

export type { ListingStatus };
export type OperationType = "sale" | "rent";

/** What the form needs from a stored property, with its column names. */
export interface Property {
  id: number;
  title_bg: string;
  title_en: string | null;
  description_bg: string | null;
  description_en: string | null;
  address_bg: string | null;
  price_eur: number | null;
  price_bgn: number | null;
  operation_type: OperationType;
  status: ListingStatus;
  category_id: number;
  neighborhood_id: number;
  area_sqm: number | null;
  rooms: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  floor: number | null;
  total_floors: number | null;
  year_built: number | null;
  latitude: number | null;
  longitude: number | null;
}
