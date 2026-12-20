import { z } from "zod";
import { PROPERTY_FORM_RULES, type PropertyDraft } from "@/modules/listings/property/domain";

const { title, description, address, priceEur, category, neighborhood } = PROPERTY_FORM_RULES;

/** An empty number field gives NaN, which is fine: the form has no required numbers. */
const orEmpty = (number: z.ZodNumber) => z.union([number, z.nan()]);
const optional = (number: z.ZodNumber) => orEmpty(number).optional().nullable();
const choice = (message: string) => orEmpty(z.number().int().positive({ message }));

/** Checks the form's values in the browser. */
export const propertyFormSchema = z.object({
  title_bg: z.string().min(title.min, title.required).max(title.max, title.tooLong),
  title_en: z.string().max(title.max, title.tooLong).optional().nullable(),
  description_bg: z.string().min(description.min, description.required).max(description.max, description.tooLong),
  description_en: z.string().max(description.max, description.tooLong).optional().nullable(),
  address_bg: z.string().min(address.min, address.required),
  price_eur: orEmpty(z.number().min(priceEur.min, priceEur.tooLow)),
  price_bgn: optional(z.number().min(0)),
  operation_type: z.enum(["sale", "rent"]),
  status: z.enum(["available", "under_offer", "sold", "rented", "archived"]),
  category_id: choice(category.required),
  neighborhood_id: choice(neighborhood.required),
  area_sqm: optional(z.number().min(0)),
  rooms: optional(z.number().int()),
  bedrooms: optional(z.number().int()),
  bathrooms: optional(z.number().int()),
  floor: optional(z.number().int()),
  total_floors: optional(z.number().int()),
  year_built: optional(z.number().int()),
  latitude: optional(z.number()),
  longitude: optional(z.number()),
  features: z.array(z.number()).optional(),
}) satisfies z.ZodType<PropertyDraft>;
