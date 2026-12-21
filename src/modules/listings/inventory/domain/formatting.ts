/** What a cell shows when there is nothing to show. */
export const NO_VALUE = "—";

/** The price in euro, else in leva. */
export function formatPrice(priceEur: number | null, priceBgn: number | null): string {
  if (priceEur !== null) return `€${priceEur.toLocaleString("bg-BG")}`;
  if (priceBgn !== null) return `${priceBgn.toLocaleString("bg-BG")} лв`;
  return NO_VALUE;
}

const THOUSAND = 1_000;
const MILLION = 1_000_000;
/** From here on one decimal of a thousand rounds up to "1000.0K". */
const ALMOST_A_MILLION = 999_950;

/** 999, 1.5K, 2.5M. */
export function formatViewCount(count: number | null): string {
  const views = count ?? 0;
  if (views < THOUSAND) return String(views);
  if (views < ALMOST_A_MILLION) return `${(views / THOUSAND).toFixed(1)}K`;
  return `${(views / MILLION).toFixed(1)}M`;
}
