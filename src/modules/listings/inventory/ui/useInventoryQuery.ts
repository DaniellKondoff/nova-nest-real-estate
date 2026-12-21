import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { changedQuery, queryFromParams, queryToParams, type ListingQuery } from "@/modules/listings/inventory/domain";

const PAGE = "/admin/properties/";

/**
 * The query lives in the address, so a reload, the back button and a shared link keep the view. Every filter and
 * page is a step back; a search is one step, however long the admin types.
 */
export function useInventoryQuery() {
  const router = useRouter();
  const params = useSearchParams().toString();
  const query = useMemo(() => queryFromParams(params), [params]);

  // The address follows a moment after a change, and another change may come before that.
  const latest = useRef(query);
  useEffect(() => void (latest.current = query), [query]);

  const go = useCallback(
    (change: Partial<ListingQuery>, how: "push" | "replace") => {
      const next = changedQuery(latest.current, change);
      if (next === latest.current) return;
      latest.current = next;
      const text = queryToParams(next);
      router[how](text ? `${PAGE}?${text}` : PAGE, { scroll: false });
    },
    [router]
  );

  const changeQuery = useCallback(
    (change: Partial<ListingQuery>) =>
      go(change, Object.keys(change).every((key) => key === "search") ? "replace" : "push"),
    [go]
  );
  /** Leaves a page that doesn't exist; the back button doesn't return to it. */
  const correctPage = useCallback((page: number) => go({ page }, "replace"), [go]);

  return { query, changeQuery, correctPage };
}
