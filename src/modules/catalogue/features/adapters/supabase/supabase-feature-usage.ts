import type { SupabaseClient } from "@supabase/supabase-js";
import type { ListingUsage } from "@/modules/catalogue/shared/application/ports.server";
import { CatalogueError } from "@/modules/catalogue/shared/domain";
import type { Database } from "@/types/database.generated";

export function createSupabaseFeatureUsage(supabase: SupabaseClient<Database>): ListingUsage {
  return {
    async isUsed(id) {
      const { data, error } = await supabase
        .from("property_property_features")
        .select("property_id")
        .eq("feature_id", id)
        .limit(1);
      if (error) {
        throw new CatalogueError("unavailable", "Грешка при проверка на използване на характеристика", { cause: error });
      }
      return data.length > 0;
    },
  };
}
