import type { SupabaseClient } from "@supabase/supabase-js";
import type { Category, CategoryData } from "@/modules/catalogue/categories/domain";
import type { CatalogueRepository, SlugLookup } from "@/modules/catalogue/shared/application/ports.server";
import { CatalogueError } from "@/modules/catalogue/shared/domain";
import type { Database } from "@/types/database.generated";

const COLUMNS = "id, name_bg, name_en, slug, icon, is_active, sort_order, created_at";

const unavailable = (message: string, cause: unknown) => new CatalogueError("unavailable", message, { cause });

export function createSupabaseCategoryRepository(
  supabase: SupabaseClient<Database>
): CatalogueRepository<Category, CategoryData, Partial<CategoryData>> & SlugLookup {
  return {
    async list() {
      const { data, error } = await supabase
        .from("property_categories")
        .select(COLUMNS)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true });
      if (error) throw unavailable("Грешка при зареждане на категории", error);
      return data;
    },

    /** Today's behaviour: a lookup that fails counts as "not found". */
    async findById(id) {
      const { data } = await supabase.from("property_categories").select(COLUMNS).eq("id", id).single();
      return data;
    },

    /** Today's behaviour: a lookup that fails counts as a free slug. The unique column still refuses a duplicate. */
    async findIdBySlug(slug) {
      const { data } = await supabase.from("property_categories").select("id").eq("slug", slug).single();
      return data && data.id;
    },

    async insert(category) {
      const { data, error } = await supabase
        .from("property_categories")
        .insert({ ...category, name_en: category.name_en || null, icon: category.icon || null })
        .select(COLUMNS)
        .single();
      if (error) throw unavailable("Грешка при създаване на категория", error);
      return data;
    },

    async update(id, changes) {
      const { data, error } = await supabase
        .from("property_categories")
        .update({
          ...changes,
          ...(changes.name_en !== undefined && { name_en: changes.name_en || null }),
          ...(changes.icon !== undefined && { icon: changes.icon || null }),
        })
        .eq("id", id)
        .select(COLUMNS)
        .single();
      if (error) throw unavailable("Грешка при обновяване на категория", error);
      return data;
    },

    async delete(id) {
      const { error } = await supabase.from("property_categories").delete().eq("id", id);
      if (error) throw unavailable("Грешка при изтриване на категория", error);
    },
  };
}
