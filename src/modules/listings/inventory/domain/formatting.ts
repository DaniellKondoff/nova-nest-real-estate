/** What a cell shows when there is nothing to show. */
export const NO_VALUE = "—";

/** The price in euro, else in leva. A price of 0 counts as missing. */
export function formatPrice(priceEur: number | null, priceBgn: number | null): string {
  if (priceEur) return `€${priceEur.toLocaleString("bg-BG")}`;
  if (priceBgn) return `${priceBgn.toLocaleString("bg-BG")} лв`;
  return NO_VALUE;
}

const THOUSAND = 1_000;
const MILLION = 1_000_000;

/** 999, 1.5K, 2.5M. */
export function formatViewCount(count: number | null): string {
  const views = count ?? 0;
  if (views < THOUSAND) return String(views);
  if (views < MILLION) return `${(views / THOUSAND).toFixed(1)}K`;
  return `${(views / MILLION).toFixed(1)}M`;
}
