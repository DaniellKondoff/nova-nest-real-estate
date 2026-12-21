import { useEffect, useState } from "react";

const SEARCH_DELAY_MS = 300;

/**
 * The text in the search box. It becomes the search 300 ms after the last change, and follows a search that was
 * changed from outside (the back button), but not the late echo of its own.
 */
export function useSearchTerm(search: string, onSearch: (search: string) => void) {
  const [term, setTerm] = useState(search);
  const [seen, setSeen] = useState(search);
  const [sent, setSent] = useState(search);

  if (search !== seen) {
    setSeen(search);
    if (search !== sent) {
      setSent(search);
      setTerm(search);
    }
  }

  useEffect(() => {
    if (term === sent) return;
    const timer = setTimeout(() => {
      setSent(term);
      onSearch(term);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [term, sent, onSearch]);

  return [term, setTerm] as const;
}
