import type { SupabaseClient } from "@supabase/supabase-js";
import type { PropertyRepository } from "@/modules/listings/property/application/ports.server";
import { ListingError } from "@/modules/listings/shared/domain";
import type { Database } from "@/types/database.generated";

export const createSupabasePropertyRepository = (supabase: SupabaseClient<Database>): PropertyRepository => ({
  async insert(data, createdBy) {
    const { data: property, error } = await supabase
      .from("properties")
      .insert({ ...data, created_by: createdBy })
      .select("id")
      .single();
    if (error) throw new ListingError("unavailable", "Грешка при създаване на имот", { cause: error });
    return property;
  },

  /** An unknown id is a failed update too. */
  async update(id, data) {
    const { data: property, error } = await supabase.from("properties").update(data).eq("id", id).select("id").single();
    if (error) throw new ListingError("unavailable", "Грешка при обновяване на имот", { cause: error });
    return property;
  },

  /** A failed lookup counts as "no such property". */
  async exists(id) {
    const { error } = await supabase.from("properties").select("id").eq("id", id).single();
    return !error;
  },

  async delete(id) {
    const { error } = await supabase.from("properties").delete().eq("id", id);
    if (error) throw new ListingError("unavailable", "Грешка при изтриване на имот", { cause: error });
  },
});
