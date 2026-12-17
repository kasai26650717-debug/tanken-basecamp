"use client";

import { collection, doc, documentId, limit, orderBy, query, where } from "firebase/firestore";
import { fb } from "./firebase";
import { useLiveDoc, useLiveQuery } from "./live";
import type { Gear, Notice, Plan, Post, Profile, Thread } from "./types";
import { today } from "./util";

/*
 * Every query the app makes, in one place. Each page asks only for what it
 * shows, so opening the app reads tens of documents rather than everything.
 */

const col = (name: string) => collection(fb().db, name);

/** Plans that are not finished: for the home page and overdue warnings. */
export const useActivePlans = () =>
  useLiveQuery<Plan>("plans:active", () => query(col("plans"), where("status", "in", ["計画中", "確定", "実施中"])));

/** Newest 200 plans: for the plans list and the members page. */
export const useAllPlans = () =>
  useLiveQuery<Plan>("plans:all", () => query(col("plans"), orderBy("createdAt", "desc"), limit(200)));

export const usePlan = (id: string | null) => useLiveDoc<Plan>(id ? `plan:${id}` : null, () => doc(fb().db, "plans", id!));

/** Plans that list this item of club gear. */
export const usePlansUsingGear = (gearId: string) =>
  useLiveQuery<Plan>(`plans:gear:${gearId}`, () => query(col("plans"), where("gearIds", "array-contains", gearId)));

export const useAllGear = () => useLiveQuery<Gear>("gear:all", () => query(col("gear"), orderBy("name")));

export const useGear = (id: string | null) => useLiveDoc<Gear>(id ? `gear:${id}` : null, () => doc(fb().db, "gear", id!));

/** Specific items (up to 30), e.g. the gear a plan takes. */
export const useGearByIds = (ids: string[]) => {
  const list = [...new Set(ids.filter(Boolean))].sort().slice(0, 30);
  return useLiveQuery<Gear>(list.length ? `gear:ids:${list.join(",")}` : null, () =>
    query(col("gear"), where(documentId(), "in", list)));
};

/** Gear that is out, needs checking or being repaired. */
export const useGearOut = () =>
  useLiveQuery<Gear>("gear:out", () => query(col("gear"), where("status", "in", ["貸出中", "要点検", "修理中"])));

/** Gear whose next inspection date has arrived. */
export const useGearInspectionDue = () => {
  const t = today();
  return useLiveQuery<Gear>(`gear:due:${t}`, () => query(col("gear"), where("nextInspect", ">", ""), where("nextInspect", "<=", t)));
};

export const useThreads = (n: number) =>
  useLiveQuery<Thread>(`threads:${n}`, () => query(col("threads"), orderBy("lastAt", "desc"), limit(n)));

export const useThread = (id: string) => useLiveDoc<Thread>(`thread:${id}`, () => doc(fb().db, "threads", id));

export const usePosts = (tid: string) =>
  useLiveQuery<Post>(`posts:${tid}`, () => query(collection(fb().db, "threads", tid, "posts"), orderBy("at"), limit(1000)));

export const useMembers = () =>
  useLiveQuery<Profile & { id: string }>("members", () => col("users"));

export const useNotices = () =>
  useLiveQuery<Notice>("notices", () => query(col("notifications"), orderBy("createdAt", "desc"), limit(30)));
