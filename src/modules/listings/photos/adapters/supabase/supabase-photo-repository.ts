import type { SupabaseClient } from "@supabase/supabase-js";
import type { PhotoRepository } from "@/modules/listings/photos/application/ports.server";
import { ListingError } from "@/modules/listings/shared/domain";
import type { Database } from "@/types/database.generated";

const COLUMNS = "id, property_id, url, alt_text_bg, is_primary, sort_order";

export const createSupabasePhotoRepository = (supabase: SupabaseClient<Database>): PhotoRepository => ({
  /** A failed lookup counts as "no such property". */
  async propertyExists(propertyId) {
    const { data, error } = await supabase.from("properties").select("id").eq("id", propertyId).single();
    return !error && data !== null;
  },

  async insert(propertyId, photos) {
    const { data, error } = await supabase
      .from("property_images")
      .insert(photos.map((photo) => ({ property_id: propertyId, ...photo })))
      .select(COLUMNS);
    if (error) throw new ListingError("unavailable", "Грешка при запазване на снимките", { cause: error });
    return data;
  },

  async delete(photoIds) {
    const { error } = await supabase.from("property_images").delete().in("id", photoIds);
    if (error) throw new ListingError("unavailable", "Грешка при изтриване на снимките", { cause: error });
  },
});
