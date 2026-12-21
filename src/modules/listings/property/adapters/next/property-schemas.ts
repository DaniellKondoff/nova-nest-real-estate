import type { PropertyInput } from "@/modules/listings/property/application/ports.server";
import { createPropertySchema } from "@/modules/listings/property/adapters/schema/property-schema";
import { ListingError } from "@/modules/listings/shared/domain";

/** Checks a save request. What is wrong goes to the form as details, one issue per problem. */
export function parsePropertyInput(body: unknown): PropertyInput {
  const result = createPropertySchema(new Date().getFullYear()).safeParse(body);
  if (!result.success) throw new ListingError("validation", "Невалидни данни", { details: result.error.issues });

  const { features, ...data } = result.data;
  return {
    data: {
      ...data,
      title_en: data.title_en || null,
      description_en: data.description_en || null,
      total_floors: data.total_floors ?? null,
    },
    featureIds: features,
  };
}
