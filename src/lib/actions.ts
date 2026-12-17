import {
  addDoc, arrayUnion, collection, doc, getDocs, increment, runTransaction, setDoc, updateDoc, writeBatch,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { fb } from "./firebase";
import type { Gear, GearDraft, Image, Notice, Participant, Plan, PlanDraft, Profile } from "./types";
import { idh, who } from "./util";

/* ---------- notifications ---------- */

export function notify(me: Profile, type: Notice["type"], text: string, link: string) {
  return addDoc(collection(fb().db, "notifications"), {
    type, text, link, actorUid: me.uid, createdAt: Date.now(),
  });
}

export function markRead(uid: string) {
  return updateDoc(doc(fb().db, "users", uid), { lastReadAt: Date.now() });
}

/* ---------- profile ---------- */

export async function saveProfile(uid: string, v: { name: string; grade: string; campus: string }, isNew: boolean) {
  const now = Date.now();
  const data = isNew
    ? { uid, ...v, createdAt: now, updatedAt: now, lastReadAt: now }
    : { ...v, updatedAt: now };
  if (isNew) {
    await setDoc(doc(fb().db, "users", uid), data);
    await notify({ uid, ...v, createdAt: now }, "member", `${who(v)}が部員登録しました`, "/members");
  } else {
    await updateDoc(doc(fb().db, "users", uid), data);
  }
}

/* ---------- images ---------- */

async function shrink(f: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type)) return f;
  try {
    const b = await createImageBitmap(f);
    const s = Math.min(1, 1600 / Math.max(b.width, b.height));
    const c = document.createElement("canvas");
    c.width = Math.round(b.width * s);
    c.height = Math.round(b.height * s);
    c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob((x) => r(x ?? f), "image/jpeg", 0.85));
  } catch {
    return f;
  }
}

export async function uploadImage(file: File, uid: string): Promise<Image> {
  const blob = await shrink(file);
  const type = blob.type || "image/jpeg";
  const ext = type.split("/")[1]?.replace("jpeg", "jpg") || "jpg";
  const path = `uploads/${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const r = ref(fb().storage, path);
  await uploadBytes(r, blob, { contentType: type });
  return { url: await getDownloadURL(r), path };
}

/* ---------- plans ---------- */

function cleanPlan(d: PlanDraft): PlanDraft {
  return {
    ...d,
    title: d.title.trim(),
    participants: d.participants.filter((x) => x.name.trim()).map((x) => ({ ...(x.uid ? { uid: x.uid } : {}), name: x.name.trim(), role: x.role.trim() })),
    gear: d.gear.filter((x) => x.name.trim()).map((x) => ({ gearId: x.gearId || "", name: x.name.trim(), qty: Number(x.qty) || 1 })),
    personal: d.personal.map((s) => s.trim()).filter(Boolean),
    sections: d.sections.filter((s) => s.title.trim() || s.body.trim() || s.img).map((s) => ({ ...s, img: s.img ?? null })),
  };
}

export async function savePlan(me: Profile, d: PlanDraft, id?: string) {
  const data = { ...cleanPlan(d), updatedAt: Date.now() };
  if (id) {
    await updateDoc(doc(fb().db, "plans", id), data);
    return id;
  }
  const r = await addDoc(collection(fb().db, "plans"), { ...data, report: null, createdBy: me.uid, createdAt: Date.now() });
  await notify(me, "plan", `${who(me)}が活動計画「${data.title}」を作成しました`, `/plans/${r.id}`);
  return r.id;
}

/** Join or leave a plan. Runs as a transaction so two people joining at once both stick. */
export async function toggleJoin(me: Profile, plan: Plan) {
  const r = doc(fb().db, "plans", plan.id);
  const joined = await runTransaction(fb().db, async (tx) => {
    const s = await tx.get(r);
    if (!s.exists()) throw new Error("not found");
    const list = ((s.data().participants ?? []) as Participant[]);
    const has = list.some((x) => x.uid === me.uid);
    const next = has ? list.filter((x) => x.uid !== me.uid) : [...list, { uid: me.uid, name: me.name, role: "" }];
    tx.update(r, { participants: next });
    return !has;
  });
  if (joined) await notify(me, "join", `${who(me)}が「${plan.title}」に参加します`, `/plans/${plan.id}`);
  return joined;
}

export function reportReturn(plan: Plan, by: string | null) {
  return updateDoc(doc(fb().db, "plans", plan.id), by === null
    ? { report: null, status: "実施中" }
    : { report: { returnedAt: new Date().toISOString(), by }, status: "完了" });
}

/** Mark every club item listed on the plan as lent out to it, or as returned. */
export async function lendPlanGear(plan: Plan, gear: Gear[], lend: boolean) {
  const b = writeBatch(fb().db);
  let n = 0;
  for (const r of plan.gear) {
    const g = gear.find((x) => x.id === r.gearId);
    if (!g) continue;
    if (lend) b.update(doc(fb().db, "gear", g.id), { status: "貸出中", borrower: plan.title });
    else if (g.status === "貸出中") b.update(doc(fb().db, "gear", g.id), { status: "使用可", borrower: "" });
    else continue;
    n++;
  }
  if (n) await b.commit();
  return n;
}

/* ---------- gear ---------- */

export async function saveGear(d: GearDraft, id?: string) {
  const data = { ...d, name: d.name.trim(), qty: Number(d.qty) || 0, updatedAt: Date.now() };
  if (id) {
    await updateDoc(doc(fb().db, "gear", id), data);
    return id;
  }
  const r = await addDoc(collection(fb().db, "gear"), { ...data, log: [], createdAt: Date.now() });
  return r.id;
}

export function addGearLog(g: Gear, date: string, text: string, by: string) {
  const upd: Record<string, unknown> = { log: arrayUnion({ date, text, by, at: Date.now() }) };
  if (/点検/.test(text) && (!g.inspectedAt || date > g.inspectedAt)) upd.inspectedAt = date;
  return updateDoc(doc(fb().db, "gear", g.id), upd);
}

export function removeGearLog(g: Gear, at: number) {
  const r = doc(fb().db, "gear", g.id);
  return runTransaction(fb().db, async (tx) => {
    const s = await tx.get(r);
    const log = ((s.data()?.log ?? []) as { at: number }[]).filter((l) => l.at !== at);
    tx.update(r, { log });
  });
}

/* ---------- board ---------- */

export async function createThread(me: Profile, title: string, name: string, body: string, img: Image | null) {
  const at = Date.now();
  const t = await addDoc(collection(fb().db, "threads"), { title, createdAt: at, lastAt: at, count: 1, uid: me.uid });
  await addDoc(collection(fb().db, "threads", t.id, "posts"), { name, body, at, uid: me.uid, idh: idh(me.uid), img, deleted: false });
  await notify(me, "thread", `新しいスレッド「${title}」が立ちました`, `/board/${t.id}`);
  return t.id;
}

export async function replyThread(me: Profile, tid: string, name: string, body: string, img: Image | null, sage: boolean) {
  const at = Date.now();
  await addDoc(collection(fb().db, "threads", tid, "posts"), { name, body, at, uid: me.uid, idh: idh(me.uid), img, deleted: false });
  await updateDoc(doc(fb().db, "threads", tid), sage ? { count: increment(1) } : { count: increment(1), lastAt: at });
}

export function deletePost(tid: string, pid: string) {
  return updateDoc(doc(fb().db, "threads", tid, "posts", pid), { deleted: true, body: "", img: null });
}

export async function deleteThread(tid: string) {
  const posts = await getDocs(collection(fb().db, "threads", tid, "posts"));
  const docs = posts.docs;
  for (let i = 0; i < docs.length; i += 400) {
    const b = writeBatch(fb().db);
    docs.slice(i, i + 400).forEach((d) => b.delete(d.ref));
    await b.commit();
  }
  const b = writeBatch(fb().db);
  b.delete(doc(fb().db, "threads", tid));
  await b.commit();
}
