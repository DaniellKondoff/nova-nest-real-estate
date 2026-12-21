import type { SupabaseClient } from "@supabase/supabase-js";
import type { FeatureLinks } from "@/modules/listings/property/application/ports.server";
import type { Database } from "@/types/database.generated";

export function createSupabaseFeatureLinks(supabase: SupabaseClient<Database>): FeatureLinks {
  async function insert(propertyId: number, featureIds: readonly number[]) {
    const { error } = await supabase
      .from("property_property_features")
      .insert(featureIds.map((feature_id) => ({ property_id: propertyId, feature_id })));
    if (error) throw error;
  }

  return {
    add: insert,
    async replace(propertyId, featureIds) {
      const { error } = await supabase.from("property_property_features").delete().eq("property_id", propertyId);
      // The new links are tried also when the old ones couldn't be removed.
      if (featureIds.length > 0) await insert(propertyId, featureIds);
      if (error) throw error;
    },
  };
}
