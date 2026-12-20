import type { FieldErrors } from "@/modules/catalogue/shared/domain";

/** The centre of a neighborhood on the map. */
export interface Coordinates {
  center_lat: number;
  center_lng: number;
}

/** The coordinates as they are stored: null when a neighborhood has none. */
export type StoredCoordinates = { [Field in keyof Coordinates]: Coordinates[Field] | null };

export const NO_COORDINATES: Readonly<StoredCoordinates> = { center_lat: null, center_lng: null };

/** The two coordinates as typed in the form. "" means not filled in. */
export interface CoordinatesDraft {
  center_lat: string;
  center_lng: string;
}

const MAX_LATITUDE = 90;
const MAX_LONGITUDE = 180;

export const COORDINATES_MESSAGES = {
  incomplete: "Ако е предоставена една координата, трябва да бъдат предоставени и двете",
  latitudeInvalid: `Невалидна ширина (трябва да бъде между -${MAX_LATITUDE} и ${MAX_LATITUDE})`,
  longitudeInvalid: `Невалидна дължина (трябва да бъде между -${MAX_LONGITUDE} и ${MAX_LONGITUDE})`,
} as const;

const isFilledIn = (value: string) => value.trim() !== "";

/** Both coordinates or neither, each within its range. One missing coordinate puts the same message on both fields. */
export function validateCoordinates(draft: CoordinatesDraft): FieldErrors<CoordinatesDraft> {
  const hasLatitude = isFilledIn(draft.center_lat);
  const hasLongitude = isFilledIn(draft.center_lng);

  if (hasLatitude !== hasLongitude) {
    return { center_lat: COORDINATES_MESSAGES.incomplete, center_lng: COORDINATES_MESSAGES.incomplete };
  }

  const errors: FieldErrors<CoordinatesDraft> = {};
  const coordinates = parseCoordinates(draft);
  if (!coordinates) return errors;

  if (!isWithin(coordinates.center_lat, MAX_LATITUDE)) errors.center_lat = COORDINATES_MESSAGES.latitudeInvalid;
  if (!isWithin(coordinates.center_lng, MAX_LONGITUDE)) errors.center_lng = COORDINATES_MESSAGES.longitudeInvalid;
  return errors;
}

/** The typed coordinates as numbers, or undefined unless both are filled in. Doesn't check them. */
export function parseCoordinates(draft: CoordinatesDraft): Coordinates | undefined {
  if (!isFilledIn(draft.center_lat) || !isFilledIn(draft.center_lng)) return undefined;
  return { center_lat: parseFloat(draft.center_lat), center_lng: parseFloat(draft.center_lng) };
}

/** False for NaN, which is what text that isn't a number becomes. */
function isWithin(value: number, limit: number): boolean {
  return value >= -limit && value <= limit;
}
