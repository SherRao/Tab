"use client";

import { useEffect, useState } from "react";
import { people } from "@/content/en/people";

export interface AccountMatch {
  id: number;
  username: string;
  displayName: string;
  /** Stored picture choice; resolve it with `resolveAvatar`. */
  avatar: string | null;
}

export function useAccountSearch(query: string, enabled: boolean) {
  const [matches, setMatches] = useState<AccountMatch[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      if (!enabled || query.trim().length < 2) {
        setMatches([]);
        setError(null);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/accounts/search?q=${encodeURIComponent(query.trim())}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("search failed");
        const data = (await res.json()) as { accounts: AccountMatch[] };
        setMatches(data.accounts);
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
        setMatches([]);
        setError(people.chooser.searchFailed);
      } finally {
        setLoading(false);
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, enabled]);
  return { matches, loading, error };
}
