import { z } from "zod";
import type { PropertyInput } from "@/modules/listings/property/application/ports.server";
import { PROPERTY_API_RULES } from "@/modules/listings/property/domain";
import { ListingError } from "@/modules/listings/shared/domain";

const { title, description, address, yearBuilt } = PROPERTY_API_RULES;

const id = z.number().int().positive();
const optional = (number: z.ZodNumber) => number.nullable().optional();
const atLeastZero = z.number().min(0);

/** Checks a save request. It must accept and refuse exactly what AdminPropertySchema in @/lib/validations does. */
export const propertyApiSchema = z.object({
  title_bg: z.string().min(title.min, title.required),
  description_bg: z.string().min(description.min, description.required),
  address_bg: z.string().min(address.min, address.required).nullable().optional(),
  category_id: id,
  neighborhood_id: id,
  operation_type: z.enum(["sale", "rent"]),
  status: z.enum(["available", "under_offer", "sold", "rented", "archived"]),
  price_eur: optional(atLeastZero),
  price_bgn: optional(atLeastZero),
  area_sqm: optional(atLeastZero),
  rooms: optional(atLeastZero.int()),
  bedrooms: optional(atLeastZero.int()),
  bathrooms: optional(atLeastZero.int()),
  floor: optional(atLeastZero.int()),
  year_built: optional(z.number().int().min(yearBuilt.min).max(new Date().getFullYear())),
  latitude: optional(z.number()),
  longitude: optional(z.number()),
});

/** The values the API takes from the request without checking them. */
interface UncheckedValues {
  title_en?: string;
  description_en?: string;
  total_floors?: number;
  features?: unknown;
}

export function parsePropertyInput(body: unknown): PropertyInput {
  const result = propertyApiSchema.safeParse(body);
  if (!result.success) throw new ListingError("validation", "Невалидни данни", { details: result.error.issues });

  const { title_en, description_en, total_floors, features } = body as UncheckedValues;
  return {
    data: {
      ...result.data,
      title_en: title_en || null,
      description_en: description_en || null,
      total_floors: total_floors || null,
    },
    ...(features !== undefined && { featureIds: Array.isArray(features) ? features : [] }),
  };
}
