// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * What a link asks of a screen, read from its query (CR-19): a notification's button,
 * or another screen's link. The App Router keeps a screen mounted when only its query
 * changes, so every new query that parses is a new event: a new object, even when the
 * same link comes twice. Compare by identity to act once per link.
 *
 * The query then leaves the address. Next.js follows `history.replaceState` (its
 * useSearchParams updates), and unlike router.replace it needs no trip to the server.
 */
export function useLink<T extends object>(parse: (search: string) => T | null): [T | null, (link: T | null) => void] {
  const query = useSearchParams().toString();
  const pathname = usePathname();
  const [seen, setSeen] = useState(query);
  const [link, setLink] = useState<T | null>(() => (query ? parse(`?${query}`) : null));
  if (query !== seen) {
    setSeen(query);
    const next = query ? parse(`?${query}`) : null;
    if (next) setLink(next);
  }

  useEffect(() => {
    if (query) window.history.replaceState(null, "", pathname);
  }, [query, pathname]);

  return [link, setLink];
}
