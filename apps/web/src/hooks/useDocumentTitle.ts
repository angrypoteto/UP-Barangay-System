'use client';

import { useEffect } from 'react';

const SITE = 'Barangay U.P. Campus';

/**
 * Sets the browser tab title.
 *
 * The root layout defines a `'%s | Barangay U.P. Campus'` template, but every
 * dashboard page is a client component and so cannot export `metadata` — the
 * template was never filled in and all 30-odd pages shared one identical
 * title. An admin with Users, Concerns and Analytics open saw three tabs
 * reading the same thing.
 */
export function useDocumentTitle(title: string | null) {
  useEffect(() => {
    if (!title) return;
    const previous = document.title;
    document.title = `${title} | ${SITE}`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
