"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { createContext, useContext, useEffect, useState } from "react";
import { fb } from "@/lib/firebase";
import type { Profile } from "@/lib/types";

/** undefined = still loading; null = signed out / no profile yet. */
type Ctx = { user: User | null | undefined; profile: Profile | null | undefined };
const AuthCtx = createContext<Ctx>({ user: undefined, profile: undefined });
export const useAuth = () => useContext(AuthCtx);

export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);

  useEffect(() => onAuthStateChanged(fb().auth, (u) => {
    setUser(u);
    if (!u) setProfile(null);
    else setProfile(undefined);
  }), []);

  useEffect(() => {
    if (!user) return;
    return onSnapshot(
      doc(fb().db, "users", user.uid),
      { includeMetadataChanges: true },
      (s) => {
        // A brand-new profile shows up here before the server has stored it.
        // The security rules only treat someone as a member once it is stored,
        // so wait for that before the app starts reading club data.
        if (s.metadata.hasPendingWrites && s.exists()) {
          setProfile((cur) => (cur ? { ...(s.data() as Profile), uid: s.id } : cur));
          return;
        }
        // Offline with nothing cached: don't conclude "no profile" (that would
        // send an existing member to the registration page).
        if (!s.exists() && s.metadata.fromCache) return;
        setProfile(s.exists() ? ({ ...(s.data() as Profile), uid: s.id }) : null);
      },
      () => setProfile(null),
    );
  }, [user]);

  return <AuthCtx.Provider value={{ user, profile }}>{children}</AuthCtx.Provider>;
}
