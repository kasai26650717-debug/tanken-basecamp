"use client";

import { collection, limit, onSnapshot, orderBy, query, type Query } from "firebase/firestore";
import { createContext, useContext, useEffect, useState } from "react";
import { fb } from "@/lib/firebase";
import type { Gear, Notice, Plan, Profile, Thread } from "@/lib/types";

type Data = {
  plans: Plan[];
  gear: Gear[];
  threads: Thread[];
  members: Profile[];
  notices: Notice[];
  loaded: Record<string, boolean>;
  error: string | null;
};
const empty: Data = { plans: [], gear: [], threads: [], members: [], notices: [], loaded: {}, error: null };
const DataCtx = createContext<Data>(empty);
export const useData = () => useContext(DataCtx);

/**
 * One live subscription per collection for the whole signed-in app, so every
 * page sees other members' edits as they happen.
 */
export default function DataProvider({ children }: { children: React.ReactNode }) {
  const [d, setD] = useState<Data>(empty);

  useEffect(() => {
    const { db } = fb();
    const subs: [keyof Data, Query][] = [
      ["plans", collection(db, "plans")],
      ["gear", query(collection(db, "gear"), orderBy("name"))],
      ["threads", query(collection(db, "threads"), orderBy("lastAt", "desc"), limit(300))],
      ["members", collection(db, "users")],
      ["notices", query(collection(db, "notifications"), orderBy("createdAt", "desc"), limit(50))],
    ];
    const offs = subs.map(([key, q]) =>
      onSnapshot(
        q,
        (s) => {
          const rows = s.docs.map((x) => ({ ...x.data(), id: x.id, ...(key === "members" ? { uid: x.id } : {}) }));
          setD((p) => ({ ...p, [key]: rows, loaded: { ...p.loaded, [key]: true } }));
        },
        (e) => {
          console.error(key, e);
          setD((p) => ({ ...p, error: e.code, loaded: { ...p.loaded, [key]: true } }));
        },
      ),
    );
    return () => offs.forEach((f) => f());
  }, []);

  return <DataCtx.Provider value={d}>{children}</DataCtx.Provider>;
}
