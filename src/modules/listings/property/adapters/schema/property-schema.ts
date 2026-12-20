import { z } from "zod";
import { PROPERTY_RULES, checkLayoutValue, layoutFields, type LayoutFieldName } from "@/modules/listings/property/domain";

const { title, description, address, priceEur, category, neighborhood, area } = PROPERTY_RULES;

/** A number that may be missing. An emptied field of the form gives NaN. */
const optionalNumber = (problemWith: (value: number) => string | null = () => null) =>
  z
    .number()
    .or(z.nan())
    .nullish()
    .superRefine((value, context) => {
      if (value === null || value === undefined || Number.isNaN(value)) return;
      const message = problemWith(value);
      if (message) context.addIssue({ code: "custom", message });
    });

const choice = (message: string) => z.number({ message }).int({ message }).positive({ message });

/** Checks a property: the form's values in the browser, and the body of a save request on the server. */
export function createPropertySchema(currentYear: number) {
  const layout = layoutFields(currentYear);
  const layoutNumber = (name: LayoutFieldName) => {
    const field = layout.find((candidate) => candidate.name === name)!;
    return optionalNumber((value) => checkLayoutValue(field, value));
  };

  return z.object({
    title_bg: z.string().min(title.min, title.required).max(title.max, title.tooLong),
    title_en: z.string().max(title.max, title.tooLong).nullish(),
    description_bg: z.string().min(description.min, description.required).max(description.max, description.tooLong),
    description_en: z.string().max(description.max, description.tooLong).nullish(),
    address_bg: z.string().min(address.min, address.required),
    price_eur: z.number({ message: priceEur.required }).min(priceEur.min, priceEur.tooLow),
    price_bgn: optionalNumber(),
    operation_type: z.enum(["sale", "rent"]),
    status: z.enum(["available", "under_offer", "sold", "rented", "archived"]),
    category_id: choice(category.required),
    neighborhood_id: choice(neighborhood.required),
    area_sqm: optionalNumber((value) => (value < area.min ? area.tooLow : null)),
    rooms: layoutNumber("rooms"),
    bedrooms: layoutNumber("bedrooms"),
    bathrooms: layoutNumber("bathrooms"),
    floor: layoutNumber("floor"),
    total_floors: layoutNumber("total_floors"),
    year_built: layoutNumber("year_built"),
    latitude: optionalNumber(),
    longitude: optionalNumber(),
    features: z.array(z.number().int().positive()).optional(),
  });
}
