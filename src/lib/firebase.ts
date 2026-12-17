import { initializeApp, getApps, type FirebaseApp } from "firebase/app";
import { getAuth, connectAuthEmulator, type Auth } from "firebase/auth";
import {
  connectFirestoreEmulator, getFirestore, initializeFirestore, persistentLocalCache,
  persistentMultipleTabManager, type Firestore,
} from "firebase/firestore";

type FB = { app: FirebaseApp; auth: Auth; db: Firestore };
let cached: FB | null = null;

/**
 * Firebase is created lazily, in the browser only, so that building the
 * Next.js app never needs the Firebase keys.
 *
 * Only Authentication and Firestore are used, so the app runs on the free
 * Spark plan (no Cloud Storage, no credit card).
 */
export function fb(): FB {
  if (cached) return cached;
  const app =
    getApps()[0] ??
    initializeApp({
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    });
  const auth = getAuth(app);
  let db: Firestore;
  try {
    // The on-device cache shows data instantly on reopen and lets photos,
    // which never change, be read from the device instead of the server.
    db = initializeFirestore(app, {
      ignoreUndefinedProperties: true,
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
  } catch {
    try {
      db = initializeFirestore(app, { ignoreUndefinedProperties: true }); // no IndexedDB (e.g. private mode)
    } catch {
      db = getFirestore(app); // already initialised (hot reload)
    }
  }
  if (process.env.NEXT_PUBLIC_USE_EMULATORS === "1") {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }
  cached = { app, auth, db };
  return cached;
}
