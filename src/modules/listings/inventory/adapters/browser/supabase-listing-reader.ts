import { getBrowserClient } from "@/lib/supabase/client";
import type { ListingReader } from "@/modules/listings/inventory/application";
import {
  INVENTORY_MESSAGES,
  rowRange,
  thumbnailOf,
  type ListingQuery,
  type ListingSummary,
} from "@/modules/listings/inventory/domain";
import { ListingError } from "@/modules/listings/shared/domain";

const COLUMNS = `
  id, title_bg, price_eur, price_bgn, status, view_count,
  category:property_categories(name_bg),
  neighborhood:neighborhoods(name_bg),
  images:property_images(url, is_primary)
` as const;

/** What Supabase answers when the range starts after the last row, without saying how many there are. */
const PAST_THE_LAST_ROW = "PGRST103";

/**
 * "Contains this text", as a value inside `or=(…)`. In LIKE a backslash takes %, _ and \ literally. PostgREST turns
 * every * into %, with no way around it, so * becomes "any one character", which finds it too. The quotes keep
 * commas and brackets in the value, and take a backslash before " and \.
 */
function containing(search: string): string {
  const pattern = `%${search.replace(/[\\%_]/g, "\\$&").replace(/\*/g, "_")}%`;
  return `"${pattern.replace(/[\\"]/g, "\\$&")}"`;
}

function select({ search, categoryId, status, page }: ListingQuery) {
  let query = getBrowserClient()
    .from("properties")
    .select(COLUMNS, { count: "exact" })
    .order("created_at", { ascending: false });
  if (search) query = query.or(`title_bg.ilike.${containing(search)},address_bg.ilike.${containing(search)}`);
  if (categoryId !== null) query = query.eq("category_id", categoryId);
  if (status) query = query.eq("status", status);
  const { from, to } = rowRange(page);
  return query.range(from, to);
}

type Row = NonNullable<Awaited<ReturnType<typeof select>>["data"]>[number];

const toSummary = (row: Row): ListingSummary => ({
  id: row.id,
  title: row.title_bg,
  priceEur: row.price_eur,
  priceBgn: row.price_bgn,
  status: row.status,
  viewCount: row.view_count,
  categoryName: row.category?.name_bg ?? null,
  neighborhoodName: row.neighborhood?.name_bg ?? null,
  thumbnailUrl: thumbnailOf(row.images),
});

/** Reads the list in the browser, with the admin's own session. */
export const supabaseListingReader: ListingReader = {
  async find(query) {
    const { data, error, count } = await select(query);
    if (error?.code === PAST_THE_LAST_ROW) return { items: [], total: (await this.find({ ...query, page: 1 })).total };
    if (error) throw new ListingError("unavailable", INVENTORY_MESSAGES.loadFailed, { cause: error });
    return { items: data.map(toSummary), total: count ?? 0 };
  },
};
