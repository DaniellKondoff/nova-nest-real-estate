import { z } from "zod";
import {
  COORDINATES_MESSAGES,
  NEIGHBORHOOD_MESSAGES,
  NEIGHBORHOOD_NAME_MAX_LENGTH,
  type Json,
  type StoredCoordinates,
} from "@/modules/catalogue/neighborhoods/domain";
import { requiredTextSchema, slugSchema } from "@/modules/catalogue/shared/adapters/next";

const nameBg = requiredTextSchema(NEIGHBORHOOD_NAME_MAX_LENGTH, {
  required: NEIGHBORHOOD_MESSAGES.nameRequired,
  tooLong: NEIGHBORHOOD_MESSAGES.nameTooLong,
});

/** Accepts any value: a request body is already JSON. */
const json = z.custom<Json>();

/** Unlike the form, the API doesn't require an English name and doesn't check the range of the coordinates. */
const details = {
  description: z.string().optional(),
  center_lat: z.number().nullable().optional(),
  center_lng: z.number().nullable().optional(),
  amenities: json.optional(),
  transport_info: json.optional(),
  seo_title: z.string().optional(),
  seo_description: z.string().optional(),
  seo_keywords: z.string().optional(),
};

/** Both given, both cleared (null) or both missing. */
const bothCoordinatesOrNeither = ({ center_lat, center_lng }: Partial<StoredCoordinates>) =>
  (center_lat === undefined) === (center_lng === undefined) && (center_lat === null) === (center_lng === null);

const incompleteCoordinates = { message: COORDINATES_MESSAGES.incomplete, path: ["center_lat", "center_lng"] };

export const neighborhoodCreateSchema = z
  .object({ name_bg: nameBg, name_en: z.string().optional(), slug: slugSchema, ...details })
  .refine(bothCoordinatesOrNeither, incompleteCoordinates);

export const neighborhoodUpdateSchema = z
  .object({ name_bg: nameBg.optional(), name_en: z.string().optional(), slug: slugSchema.optional(), ...details })
  .refine(bothCoordinatesOrNeither, incompleteCoordinates);
