import {
  addDoc, arrayUnion, collection, deleteDoc, doc, getDocs, increment, runTransaction, setDoc, updateDoc, writeBatch,
} from "firebase/firestore";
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

const FULL_MAX = 900_000; // characters; a Firestore document holds at most 1 MiB

async function draw(f: File, maxSide: number) {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(f);
  } catch {
    throw Object.assign(new Error("decode"), { code: "image/unsupported" });
  }
  const s = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(bmp.width * s));
  c.height = Math.max(1, Math.round(bmp.height * s));
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; // transparent PNGs become white, not black
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return c;
}

/** Shrink a photo to a full-size JPEG that fits in one document, plus a small thumbnail. */
async function compress(f: File) {
  let side = 1280, q = 0.8, full = "";
  for (let i = 0; i < 8; i++) {
    full = (await draw(f, side)).toDataURL("image/jpeg", q);
    if (full.length <= FULL_MAX) break;
    if (q > 0.55) q -= 0.1;
    else side = Math.round(side * 0.8);
  }
  if (full.length > FULL_MAX) throw Object.assign(new Error("too big"), { code: "image/too-big" });
  const thumb = (await draw(f, 320)).toDataURL("image/jpeg", 0.6);
  return { full, thumb };
}

/** Save a photo: the full picture goes to images/{id}; the caller keeps {id, thumb}. */
export async function uploadImage(file: File, uid: string): Promise<Image> {
  const { full, thumb } = await compress(file);
  const r = doc(collection(fb().db, "images"));
  await setDoc(r, { data: full, uid, createdAt: Date.now() });
  return { id: r.id, thumb };
}

/** Remove photos you uploaded that are no longer used. Others' photos are left alone. */
export async function deleteImages(ids: string[]) {
  for (const id of ids) await deleteDoc(doc(fb().db, "images", id)).catch(() => {});
}

/* ---------- plans ---------- */

function cleanPlan(d: PlanDraft): PlanDraft {
  return {
    ...d,
    title: d.title.trim(),
    participants: d.participants.filter((x) => x.name.trim()).map((x) => ({ ...(x.uid ? { uid: x.uid, grade: x.grade, campus: x.campus } : {}), name: x.name.trim(), role: x.role.trim() })),
    gear: d.gear.filter((x) => x.name.trim()).map((x) => ({ gearId: x.gearId || "", name: x.name.trim(), qty: Number(x.qty) || 1 })),
    personal: d.personal.map((s) => s.trim()).filter(Boolean),
    sections: d.sections.filter((s) => s.title.trim() || s.body.trim() || s.img).map((s) => ({ ...s, img: s.img ?? null })),
  };
}

export async function savePlan(me: Profile, d: PlanDraft, id?: string) {
  const clean = cleanPlan(d);
  const data = { ...clean, gearIds: [...new Set(clean.gear.map((g) => g.gearId).filter(Boolean))], updatedAt: Date.now() };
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
    const next = has ? list.filter((x) => x.uid !== me.uid) : [...list, { uid: me.uid, name: me.name, role: "", grade: me.grade, campus: me.campus }];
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
