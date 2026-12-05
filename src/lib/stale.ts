// valet — Copyright (C) 2026 Gaash
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU Affero General Public License as published
// by the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version. See <https://www.gnu.org/licenses/>.
//
// Additional terms under Section 7(b): see the NOTICE file.

/**
 * The loaders on screen whose last reload failed, so their data may be old (CR-7).
 * The banner under the header says so, and its button reloads them all.
 */
const staleLoaders = new Map<symbol, () => void>();
const listeners = new Set<() => void>();

function changed(): void {
  for (const listener of listeners) listener();
}

/** Mark one loader's data as old. Returns the function that clears the mark. */
export function markStale(reload: () => void): () => void {
  const id = Symbol("stale");
  staleLoaders.set(id, reload);
  changed();
  return () => {
    if (staleLoaders.delete(id)) changed();
  };
}

export function anyStale(): boolean {
  return staleLoaders.size > 0;
}

/** Reload every loader whose data is old. */
export function retryStale(): void {
  for (const reload of [...staleLoaders.values()]) reload();
}

export function subscribeStale(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
