import type { Property } from "@/modules/listings/property/domain";

type Columns = Omit<Property, "id">;
/** Columns the API may leave out. A missing one gets the database's default, or keeps its value on an update. */
type OptionalColumn =
  | "price_bgn"
  | "area_sqm"
  | "rooms"
  | "bedrooms"
  | "bathrooms"
  | "floor"
  | "year_built"
  | "latitude"
  | "longitude";

/** The columns a save writes. */
export type PropertyData = Omit<Columns, OptionalColumn> & Partial<Pick<Columns, OptionalColumn>>;

/** A checked save request. */
export interface PropertyInput {
  data: PropertyData;
  /** The chosen features; undefined when the request says nothing about them. */
  featureIds?: number[];
}

/** The property rows in the database. Rejects with an "unavailable" ListingError when a write fails. */
export interface PropertyRepository {
  insert(data: PropertyData, createdBy: string): Promise<{ id: number }>;
  update(id: number, data: PropertyData): Promise<{ id: number }>;
  exists(id: number): Promise<boolean>;
  /** Deletes the row for good; the database removes what belongs to it. An id that isn't there is no failure. */
  delete(id: number): Promise<void>;
}

/** Which features a property has. */
export interface FeatureLinks {
  add(propertyId: number, featureIds: readonly number[]): Promise<void>;
  replace(propertyId: number, featureIds: readonly number[]): Promise<void>;
}

/** The index behind the semantic search. */
export interface SearchIndex {
  sync(propertyId: number): Promise<void>;
}
