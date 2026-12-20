import type { SupabaseClient } from "@supabase/supabase-js";
import type { ListingUsage } from "@/modules/catalogue/shared/application/ports.server";
import { CatalogueError } from "@/modules/catalogue/shared/domain";
import type { Database } from "@/types/database.generated";

export function createSupabaseNeighborhoodUsage(supabase: SupabaseClient<Database>): ListingUsage {
  return {
    async isUsed(id) {
      const { data, error } = await supabase.from("properties").select("id").eq("neighborhood_id", id).limit(1);
      if (error) throw new CatalogueError("unavailable", "Грешка при проверка на имоти", { cause: error });
      return data.length > 0;
    },
  };
}
