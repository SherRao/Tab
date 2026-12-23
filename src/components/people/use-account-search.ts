"use client";

import { useEffect, useRef, useState } from "react";
import { people } from "@/content/en/people";

export interface AccountMatch {
  id: number;
  username: string;
  displayName: string;
  /** Stored picture choice; resolve it with `resolveAvatar`. */
  avatar: string | null;
}

/** The shortest text worth searching for. */
export const MIN_QUERY_LENGTH = 2;

const NO_MATCHES: AccountMatch[] = [];

async function fetchAccounts(query: string, signal?: AbortSignal): Promise<AccountMatch[]> {
  const res = await fetch(`/api/accounts/search?q=${encodeURIComponent(query)}`, { signal });
  if (!res.ok) throw new Error("search failed");
  const data = (await res.json()) as { accounts: AccountMatch[] };
  return data.accounts;
}

/**
 * Accounts matching the typed text. While a newer query is waiting, `matches`
 * stays the previous query's, so the rows don't vanish between keystrokes.
 */
export function useAccountSearch(text: string) {
  const query = text.trim();
  const searchable = query.length >= MIN_QUERY_LENGTH;
  /** The last query that finished, with what it found. */
  const [answer, setAnswer] = useState<{
    query: string;
    matches: AccountMatch[];
    failed: boolean;
  } | null>(null);
  if (!searchable && answer) setAnswer(null);

  useEffect(() => {
    if (!searchable) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const matches = await fetchAccounts(query, controller.signal);
        if (!controller.signal.aborted) setAnswer({ query, matches, failed: false });
      } catch {
        if (!controller.signal.aborted) setAnswer({ query, matches: NO_MATCHES, failed: true });
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, searchable]);

  const current = answer?.query === query;
  return {
    matches: answer?.matches ?? NO_MATCHES,
    loading: searchable && !current,
    error: current && answer.failed ? people.chooser.searchFailed : null,
  };
}

/** People the user shares tabs with, once `load` is called. A failure just suggests no one. */
export function useAccountSuggestions() {
  const [suggestions, setSuggestions] = useState<AccountMatch[]>(NO_MATCHES);
  const requested = useRef(false);

  async function load() {
    if (requested.current) return;
    requested.current = true;
    try {
      setSuggestions(await fetchAccounts(""));
    } catch {
      requested.current = false; // Try again on the next focus.
    }
  }

  return { suggestions, load };
}
