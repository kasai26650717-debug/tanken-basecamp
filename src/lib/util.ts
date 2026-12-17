import type { Gear, Plan, Profile } from "./types";

const W = "日月火水木金土";
export const pad = (n: number) => String(n).padStart(2, "0");

/** "12/20(土) 07:00"; adds the year when it is not this year (or when asked). */
export function fdt(s?: string | number | null, withYear = false) {
  if (!s) return "";
  const d = new Date(s);
  if (isNaN(+d)) return String(s);
  const y = withYear || d.getFullYear() !== new Date().getFullYear() ? `${d.getFullYear()}/` : "";
  return `${y}${d.getMonth() + 1}/${d.getDate()}(${W[d.getDay()]}) ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fday(s?: string | number | null) {
  if (!s) return "";
  const d = new Date(s);
  if (isNaN(+d)) return String(s);
  return `${d.getMonth() + 1}/${d.getDate()}(${W[d.getDay()]})`;
}

/** 2ch-style timestamp: 2026/12/17(木) 12:34:56 */
export function f2ch(ms: number) {
  const d = new Date(ms);
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}(${W[d.getDay()]}) ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function range(p: Pick<Plan, "start" | "end">) {
  if (!p.start) return "日程未定";
  const a = fdt(p.start);
  if (!p.end) return a;
  const s = new Date(p.start), e = new Date(p.end);
  return `${a} 〜 ${s.toDateString() === e.toDateString() ? `${pad(e.getHours())}:${pad(e.getMinutes())}` : fdt(p.end)}`;
}

/** Today's local date as YYYY-MM-DD (not toISOString, which is UTC). */
export function today() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function ago(ms: number) {
  const m = Math.round((Date.now() - ms) / 60000);
  if (m < 1) return "たった今";
  if (m < 60) return `${m}分前`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}時間前`;
  const d = Math.round(h / 24);
  return d < 30 ? `${d}日前` : fday(ms);
}

/** Daily-changing poster ID, as on 2ch: same person, same day → same ID. */
export function idh(uid: string) {
  const d = new Date();
  const s = `${uid}|${d.getFullYear()}${d.getMonth()}${d.getDate()}`;
  let a = 2166136261, b = 5381;
  for (const c of s) {
    a = Math.imul(a ^ c.charCodeAt(0), 16777619);
    b = Math.imul(b, 33) ^ c.charCodeAt(0);
  }
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let o = "";
  for (let i = 0; i < 8; i++) o += A[((i < 4 ? a >>> (i * 6) : b >>> ((i - 4) * 6)) & 63)];
  return o;
}

/** Out in the field, past the check-in deadline, and nobody has reported back. */
export function overdue(p: Plan) {
  if (!p.returnBy || p.report?.returnedAt || ["完了", "中止", "計画中"].includes(p.status)) return false;
  if (p.start && new Date(p.start) > new Date()) return false;
  return new Date(p.returnBy) < new Date();
}

export const isPast = (p: Plan) =>
  ["完了", "中止"].includes(p.status) || (!!p.end && new Date(p.end) < new Date() && p.status !== "実施中");

export const inspDue = (g: Gear) => !!g.nextInspect && g.nextInspect <= today() && g.status !== "廃棄";

export const who = (p?: Pick<Profile, "name" | "grade" | "campus"> | null) =>
  p ? `${p.name}さん（${p.grade}・${p.campus}）` : "誰か";

export function planText(p: Plan) {
  const L = [
    `【活動計画書】${p.title}`,
    `種別：${p.type}　状態：${p.status}`,
    `期間：${p.start ? fdt(p.start, true) : "未定"}${p.end ? ` 〜 ${fdt(p.end, true)}` : ""}`,
    `山域・場所：${p.area}`,
    `リーダー：${p.leader}`,
    `下山連絡の期限：${p.returnBy ? fdt(p.returnBy, true) : "未設定"}`,
  ];
  if (p.memo) L.push("", `概要：${p.memo}`);
  L.push("", `■参加者（${p.participants.length}名）`, ...p.participants.map((x) => `・${x.name}${x.role ? `（${x.role}）` : ""}`));
  L.push("", "■部の装備", ...p.gear.map((r) => `・${r.name} ×${r.qty || 1}`));
  L.push("", "■個人装備", ...p.personal.map((t) => `・${t}`));
  for (const s of p.sections) L.push("", `■${s.title}`, s.body);
  return L.join("\n");
}

export function lsGet<T>(k: string, d: T): T {
  try {
    const v = localStorage.getItem(k);
    return v == null ? d : (JSON.parse(v) as T);
  } catch {
    return d;
  }
}
export function lsSet(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
}

/** Turn a Firebase error into a message a club member can act on. */
export function errMsg(e: unknown) {
  const code = (e as { code?: string })?.code ?? "";
  const map: Record<string, string> = {
    "auth/invalid-credential": "メールアドレスかパスワードが違います",
    "auth/invalid-email": "メールアドレスの形式が正しくありません",
    "auth/email-already-in-use": "このメールアドレスはすでに登録されています。ログインしてください",
    "auth/weak-password": "パスワードは6文字以上にしてください",
    "auth/too-many-requests": "試行回数が多すぎます。しばらく待ってからお試しください",
    "auth/popup-closed-by-user": "ログインがキャンセルされました",
    "permission-denied": "権限がありません。部員登録が済んでいるか確認してください",
    unavailable: "サーバーに接続できません。通信状況を確認してください",
    "resource-exhausted": "今日の無料利用枠を使い切りました。明日（日本時間の夕方）以降にもう一度お試しください",
    "image/unsupported": "この形式の画像は読み込めません。JPEG か PNG で選んでください",
    "image/too-big": "画像が大きすぎて保存できませんでした",
  };
  return map[code] ?? "エラーが発生しました。もう一度お試しください";
}
