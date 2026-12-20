import type { SupabaseClient } from "@supabase/supabase-js";
import type { Neighborhood, NeighborhoodData } from "@/modules/catalogue/neighborhoods/domain";
import type { CatalogueRepository, SlugLookup } from "@/modules/catalogue/shared/application/ports.server";
import { CatalogueError } from "@/modules/catalogue/shared/domain";
import type { Database } from "@/types/database.generated";

const COLUMNS =
  "id, name_bg, name_en, slug, description, center_lat, center_lng, amenities, transport_info, seo_title, seo_description, seo_keywords";

const unavailable = (message: string, cause: unknown) => new CatalogueError("unavailable", message, { cause });

/**
 * A changed optional column: an empty value is stored as null, and undefined leaves the column as it is.
 * Known quirk, kept during the refactoring: a coordinate of 0 counts as empty, here and in insert.
 */
const changed = <Value>(value: Value | undefined) => (value === undefined ? undefined : value || null);

export function createSupabaseNeighborhoodRepository(
  supabase: SupabaseClient<Database>
): CatalogueRepository<Neighborhood, NeighborhoodData, Partial<NeighborhoodData>> & SlugLookup {
  return {
    async list() {
      const { data, error } = await supabase
        .from("neighborhoods")
        .select(COLUMNS)
        .order("name_bg", { ascending: true });
      if (error) throw unavailable("Грешка при зареждане на квартали", error);
      return data;
    },

    /** Today's behaviour: a lookup that fails counts as "not found". */
    async findById(id) {
      const { data } = await supabase.from("neighborhoods").select(COLUMNS).eq("id", id).single();
      return data;
    },

    /** Today's behaviour: a lookup that fails counts as a free slug. The unique column still refuses a duplicate. */
    async findIdBySlug(slug) {
      const { data } = await supabase.from("neighborhoods").select("id").eq("slug", slug).single();
      return data && data.id;
    },

    async insert(neighborhood) {
      const { data, error } = await supabase
        .from("neighborhoods")
        .insert({
          name_bg: neighborhood.name_bg,
          name_en: neighborhood.name_en || null,
          slug: neighborhood.slug,
          description: neighborhood.description || null,
          center_lat: neighborhood.center_lat || null,
          center_lng: neighborhood.center_lng || null,
          amenities: neighborhood.amenities || null,
          transport_info: neighborhood.transport_info || null,
          seo_title: neighborhood.seo_title || null,
          seo_description: neighborhood.seo_description || null,
          seo_keywords: neighborhood.seo_keywords || null,
        })
        .select(COLUMNS)
        .single();
      if (error) throw unavailable("Грешка при създаване на квартал", error);
      return data;
    },

    async update(id, changes) {
      const { data, error } = await supabase
        .from("neighborhoods")
        .update({
          name_bg: changes.name_bg,
          name_en: changed(changes.name_en),
          slug: changes.slug,
          description: changed(changes.description),
          center_lat: changed(changes.center_lat),
          center_lng: changed(changes.center_lng),
          amenities: changed(changes.amenities),
          transport_info: changed(changes.transport_info),
          seo_title: changed(changes.seo_title),
          seo_description: changed(changes.seo_description),
          seo_keywords: changed(changes.seo_keywords),
        })
        .eq("id", id)
        .select(COLUMNS)
        .single();
      if (error) throw unavailable("Грешка при обновяване на квартал", error);
      return data;
    },

    async delete(id) {
      const { error } = await supabase.from("neighborhoods").delete().eq("id", id);
      if (error) throw unavailable("Грешка при изтриване на квартал", error);
    },
  };
}
