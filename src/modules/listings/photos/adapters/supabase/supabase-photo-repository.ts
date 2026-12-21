import type { SupabaseClient } from "@supabase/supabase-js";
import type { PhotoRepository } from "@/modules/listings/photos/application/ports.server";
import { ListingError } from "@/modules/listings/shared/domain";
import type { Database } from "@/types/database.generated";

const COLUMNS = "id, property_id, url, alt_text_bg, is_primary, sort_order";

const unavailable = (message: string, cause: unknown) => new ListingError("unavailable", message, { cause });
const NOT_REMOVED = "Грешка при изтриване на снимките";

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
    if (error) throw unavailable("Грешка при запазване на снимките", error);
    return data;
  },

  async listOf(propertyId) {
    const { data, error } = await supabase.from("property_images").select(COLUMNS).eq("property_id", propertyId);
    if (error) throw unavailable(NOT_REMOVED, error);
    return data;
  },

  async delete(propertyId, photoIds) {
    const { data, error } = await supabase
      .from("property_images")
      .delete()
      .eq("property_id", propertyId)
      .in("id", photoIds)
      .select("url");
    if (error) throw unavailable(NOT_REMOVED, error);
    return data.map((photo) => photo.url);
  },

  async makePrimary(photoId) {
    const { error } = await supabase.from("property_images").update({ is_primary: true }).eq("id", photoId);
    if (error) throw unavailable(NOT_REMOVED, error);
  },
});
