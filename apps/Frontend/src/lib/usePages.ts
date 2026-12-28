import { useCallback, useEffect, useRef, useState } from "react";
import { apiJson } from "./api";

type Page<T> = { items: T[]; nextCursor: string | null };

// Loads a list a page at a time. `more` adds the next page to the end.
export function usePages<T>(path: string, read: (body: any) => Page<T>) {
  const [items, setItems] = useState<T[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const readPage = useRef(read);

  const load = useCallback(
    async (after: string | null) => {
      const query = after ? `?cursor=${encodeURIComponent(after)}` : "";
      const page = readPage.current(await apiJson(`${path}${query}`));
      setItems((current) => (after ? [...current, ...page.items] : page.items));
      setCursor(page.nextCursor);
    },
    [path],
  );

  useEffect(() => {
    load(null)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [load]);

  const more = () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    load(cursor)
      .catch((err) => setError(err.message))
      .finally(() => setLoadingMore(false));
  };

  return { items, loading, error, hasMore: !!cursor, loadingMore, more };
}
