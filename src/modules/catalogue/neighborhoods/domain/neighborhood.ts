import { generateSlug, validateRequiredText, validateSlug, type FieldErrors } from "@/modules/catalogue/shared/domain";
import { parseCoordinates, validateCoordinates, type Coordinates, type CoordinatesDraft } from "./coordinates";

/** Any JSON value, in the same shape as the generated database types. */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

/** A neighborhood ("квартал"), as the admin API returns it. */
export interface Neighborhood {
  id: number;
  name_bg: string;
  name_en?: string | null;
  slug: string;
  description?: string | null;
  center_lat?: number | null;
  center_lng?: number | null;
  amenities?: Json;
  transport_info?: Json;
  seo_title?: string | null;
  seo_description?: string | null;
  seo_keywords?: string | null;
}

/** What the admin edits in the form: every field is text, "" when empty. Amenities and transport can't be edited. */
export interface NeighborhoodDraft extends CoordinatesDraft {
  name_bg: string;
  name_en: string;
  slug: string;
  description: string;
  seo_title: string;
  seo_description: string;
  seo_keywords: string;
}

export type NeighborhoodDraftErrors = FieldErrors<NeighborhoodDraft>;

/** What the form sends to the API. A field that is undefined is left out of the JSON. */
export type NeighborhoodBody = Pick<NeighborhoodDraft, "name_bg" | "name_en" | "slug"> &
  Partial<Pick<NeighborhoodDraft, "description" | "seo_title" | "seo_description" | "seo_keywords">> &
  Partial<Coordinates>;

/**
 * What the API stores. Unlike the form, it takes amenities and transport info, and doesn't require an English name.
 * An optional field that is missing or empty means there is none.
 */
export type NeighborhoodData = Omit<NeighborhoodBody, "name_en"> &
  Partial<Pick<NeighborhoodBody, "name_en">> &
  Pick<Neighborhood, "amenities" | "transport_info">;

export const NEIGHBORHOOD_NAME_MAX_LENGTH = 100;

export const NEIGHBORHOOD_MESSAGES = {
  nameRequired: "Българското име е задължително",
  nameTooLong: `Българското име не може да бъде повече от ${NEIGHBORHOOD_NAME_MAX_LENGTH} символа`,
  englishNameRequired: "Английското име е задължително",
  englishNameTooLong: `Английското име не може да бъде повече от ${NEIGHBORHOOD_NAME_MAX_LENGTH} символа`,
  idInvalid: "Невалиден ID на квартал",
  notFound: "Кварталът не е намерен",
  slugTaken: "Квартал с този slug вече съществува",
  inUse: "Не можете да изтриете квартал, който има свързани имоти",
} as const;

export const EMPTY_NEIGHBORHOOD_DRAFT: Readonly<NeighborhoodDraft> = {
  name_bg: "",
  name_en: "",
  slug: "",
  description: "",
  center_lat: "",
  center_lng: "",
  seo_title: "",
  seo_description: "",
  seo_keywords: "",
};

export function neighborhoodToDraft(neighborhood: Neighborhood): NeighborhoodDraft {
  return {
    name_bg: neighborhood.name_bg,
    name_en: neighborhood.name_en || "",
    slug: neighborhood.slug,
    description: neighborhood.description || "",
    center_lat: neighborhood.center_lat?.toString() || "",
    center_lng: neighborhood.center_lng?.toString() || "",
    seo_title: neighborhood.seo_title || "",
    seo_description: neighborhood.seo_description || "",
    seo_keywords: neighborhood.seo_keywords || "",
  };
}

/** The form's rules. An empty result means the draft is valid. */
export function validateNeighborhoodDraft(draft: NeighborhoodDraft): NeighborhoodDraftErrors {
  const errors: NeighborhoodDraftErrors = validateCoordinates(draft);

  const nameError = validateRequiredText(draft.name_bg, NEIGHBORHOOD_NAME_MAX_LENGTH, {
    required: NEIGHBORHOOD_MESSAGES.nameRequired,
    tooLong: NEIGHBORHOOD_MESSAGES.nameTooLong,
  });
  if (nameError) errors.name_bg = nameError;

  const englishNameError = validateRequiredText(draft.name_en, NEIGHBORHOOD_NAME_MAX_LENGTH, {
    required: NEIGHBORHOOD_MESSAGES.englishNameRequired,
    tooLong: NEIGHBORHOOD_MESSAGES.englishNameTooLong,
  });
  if (englishNameError) errors.name_en = englishNameError;

  const slugError = validateSlug(draft.slug);
  if (slugError) errors.slug = slugError;

  return errors;
}

/**
 * The request body for a valid draft.
 * Known quirk, kept during the refactoring: an empty optional field is left out, and the API keeps the stored value of
 * a field it doesn't get, so a field can't be cleared on edit.
 */
export function toNeighborhoodBody(draft: NeighborhoodDraft): NeighborhoodBody {
  return {
    name_bg: draft.name_bg,
    name_en: draft.name_en,
    slug: draft.slug,
    description: draft.description || undefined,
    seo_title: draft.seo_title || undefined,
    seo_description: draft.seo_description || undefined,
    seo_keywords: draft.seo_keywords || undefined,
    ...parseCoordinates(draft),
  };
}

/** The slug the form fills in while the admin types the English name. */
export function suggestNeighborhoodSlug(nameEn: string): string {
  return generateSlug(nameEn);
}
