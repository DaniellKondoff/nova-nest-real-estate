import type { SupabaseClient } from "@supabase/supabase-js";
import type { Feature, FeatureData } from "@/modules/catalogue/features/domain";
import type { CatalogueRepository } from "@/modules/catalogue/shared/application/ports.server";
import { CatalogueError } from "@/modules/catalogue/shared/domain";
import type { Database } from "@/types/database.generated";

const COLUMNS = "id, name_bg, name_en, category, icon, is_active, sort_order, created_at";

/** PostgREST's code for "no row matched". */
const NO_ROW = "PGRST116";

const unavailable = (message: string, cause: unknown) => new CatalogueError("unavailable", message, { cause });

export function createSupabaseFeatureRepository(
  supabase: SupabaseClient<Database>
): CatalogueRepository<Feature, FeatureData, Partial<FeatureData>> {
  return {
    async list() {
      const { data, error } = await supabase
        .from("property_features")
        .select(COLUMNS)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) throw unavailable("Грешка при зареждане на характеристики", error);
      return data;
    },

    async findById(id) {
      const { data, error } = await supabase.from("property_features").select(COLUMNS).eq("id", id).single();
      if (error?.code === NO_ROW) return null;
      if (error) throw unavailable("Грешка при зареждане на характеристика", error);
      return data;
    },

    async insert(feature) {
      const { data, error } = await supabase
        .from("property_features")
        .insert({ ...feature, name_en: feature.name_en || null, icon: feature.icon || null })
        .select(COLUMNS)
        .single();
      if (error) throw unavailable("Грешка при създаване на характеристика", error);
      return data;
    },

    async update(id, changes) {
      const { data, error } = await supabase
        .from("property_features")
        .update({
          ...changes,
          ...(changes.name_en !== undefined && { name_en: changes.name_en || null }),
          ...(changes.icon !== undefined && { icon: changes.icon || null }),
        })
        .eq("id", id)
        .select(COLUMNS)
        .single();
      if (error) throw unavailable("Грешка при обновяване на характеристика", error);
      return data;
    },

    async delete(id) {
      const { error } = await supabase.from("property_features").delete().eq("id", id);
      if (error) throw unavailable("Грешка при изтриване на характеристика", error);
    },
  };
}
