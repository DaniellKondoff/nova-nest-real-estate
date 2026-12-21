import type { PublicPages } from "@/modules/listings/shared/application/ports.server";
import type { FeatureLinks, PropertyInput, PropertyRepository, SearchIndex } from "./ports.server";

interface PropertyUseCasesConfig {
  properties: Pick<PropertyRepository, "insert" | "update">;
  features: FeatureLinks;
  searchIndex: SearchIndex;
  pages: PublicPages;
  /** Checks a request body and returns its data, or throws a "validation" ListingError. */
  parse: (body: unknown) => PropertyInput;
}

/** Features and the search index are secondary: when they fail the property is saved all the same, and the log says so. */
async function logFailure(what: string, propertyId: number, work: Promise<void>): Promise<void> {
  try {
    await work;
  } catch (error) {
    console.error(`Failed to ${what} of property ${propertyId}:`, error);
  }
}

/** What an admin can do with the property record. */
export const createPropertyUseCases = ({ properties, features, searchIndex, pages, parse }: PropertyUseCasesConfig) => ({
  async create(body: unknown, createdBy: string): Promise<{ id: number }> {
    const { data, featureIds = [] } = parse(body);
    const property = await properties.insert(data, createdBy);
    if (featureIds.length > 0) await logFailure("store the features", property.id, features.add(property.id, featureIds));
    await logFailure("sync the embedding", property.id, searchIndex.sync(property.id));
    pages.revalidate();
    return property;
  },

  async update(id: number, body: unknown): Promise<{ id: number }> {
    const { data, featureIds } = parse(body);
    const property = await properties.update(id, data);
    if (featureIds) await logFailure("replace the features", id, features.replace(id, featureIds));
    pages.revalidate();
    await logFailure("sync the embedding", id, searchIndex.sync(id));
    return property;
  },
});
