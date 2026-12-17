"use client";

import { onSnapshot, type DocumentReference, type Query } from "firebase/firestore";
import { useCallback, useSyncExternalStore } from "react";

/**
 * Shared live subscriptions, opened only by the pages that need them.
 *
 * Each Firestore listener is keyed by a string; any number of components can
 * use the same key and share one listener. A listener stays open for a minute
 * after its last user leaves, so going back and forth between pages does not
 * read the same documents again (every document read counts against the free
 * daily quota).
 */
export type Live<T> = { data: T | undefined; error: string | null };
type Entry = { state: Live<unknown>; subs: Set<() => void>; stop?: () => void; timer?: ReturnType<typeof setTimeout> };

const store = new Map<string, Entry>();
const EMPTY: Live<never> = { data: undefined, error: null };
const KEEP_MS = 60_000;

function attach(key: string, start: (set: (s: Live<unknown>) => void) => () => void, cb: () => void) {
  let e = store.get(key);
  if (!e) {
    e = { state: EMPTY, subs: new Set() };
    store.set(key, e);
  }
  const entry = e;
  clearTimeout(entry.timer);
  entry.subs.add(cb);
  if (!entry.stop) {
    entry.stop = start((s) => {
      entry.state = s;
      entry.subs.forEach((f) => f());
    });
  }
  return () => {
    entry.subs.delete(cb);
    if (entry.subs.size) return;
    entry.timer = setTimeout(() => {
      entry.stop?.();
      if (store.get(key) === entry) store.delete(key);
    }, KEEP_MS);
  };
}

const read = (key: string | null) => (key ? store.get(key)?.state ?? EMPTY : EMPTY);

/** Live list of documents. Pass key = null to skip (e.g. while an id is unknown). */
export function useLiveQuery<T extends { id: string }>(key: string | null, make: () => Query): Live<T[]> {
  const subscribe = useCallback(
    (cb: () => void) =>
      key
        ? attach(key, (set) => onSnapshot(
            make(),
            (s) => set({ data: s.docs.map((d) => ({ ...d.data(), id: d.id })), error: null }),
            (err) => { console.error(key, err); set({ data: [], error: err.code }); },
          ), cb)
        : () => {},
    // `make` is described by `key`; a new key means a new query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  return useSyncExternalStore(subscribe, () => read(key), () => EMPTY) as Live<T[]>;
}

/** Live single document: undefined while loading, null if it does not exist. */
export function useLiveDoc<T extends { id: string }>(key: string | null, make: () => DocumentReference): Live<T | null> {
  const subscribe = useCallback(
    (cb: () => void) =>
      key
        ? attach(key, (set) => onSnapshot(
            make(),
            (s) => set({ data: s.exists() ? { ...s.data(), id: s.id } : null, error: null }),
            (err) => { console.error(key, err); set({ data: null, error: err.code }); },
          ), cb)
        : () => {},
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );
  return useSyncExternalStore(subscribe, () => read(key), () => EMPTY) as Live<T | null>;
}
