"use client";

import { doc, getDoc, getDocFromCache } from "firebase/firestore";
import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { fb } from "@/lib/firebase";
import type { Gear, Image, Plan } from "@/lib/types";
import { inspDue, overdue, range } from "@/lib/util";

export function StChip({ s }: { s?: string }) {
  const c = ({ 実施中: "o", 確定: "b", 中止: "x" } as Record<string, string>)[s ?? ""] ?? "";
  return <span className={`chip ${c}`}>{s || "計画中"}</span>;
}

export function GChip({ s }: { s?: string }) {
  const c = ({ 貸出中: "o", 要点検: "o", 修理中: "b", 廃棄: "x" } as Record<string, string>)[s ?? ""] ?? "";
  return <span className={`chip ${c}`}>{s || "使用可"}</span>;
}

export function PlanCard({ p }: { p: Plan }) {
  return (
    <Link className="card" href={`/plans/${p.id}`}>
      <div className="chips">
        <span className="chip">{p.type || "その他"}</span>
        <StChip s={p.status} />
        {overdue(p) && <span className="chip bad">下山連絡なし</span>}
        {p.report?.returnedAt && <span className="chip b">下山済</span>}
      </div>
      <h3>{p.title || "無題の計画"}</h3>
      <div className="meta">
        {range(p)}
        {p.area && ` · ${p.area}`} · 参加 {p.participants?.length ?? 0}名
      </div>
    </Link>
  );
}

export function GearBadges({ g }: { g: Gear }) {
  return (
    <div className="chips">
      <GChip s={g.status} />
      {inspDue(g) && <span className="chip o">点検期限</span>}
    </div>
  );
}

/** Plain text with https links and, on the board, ">>12" anchors made clickable. React escapes the rest. */
export function Linkify({ text, onAnchor }: { text: string; onAnchor?: (n: number) => void }) {
  const parts = text.split(/(https?:\/\/[^\s]+|>>\d{1,4})/g);
  return (
    <>
      {parts.map((s, i) => {
        if (/^https?:\/\//.test(s))
          return <a key={i} href={s} target="_blank" rel="noopener noreferrer">{s}</a>;
        if (onAnchor && /^>>\d+$/.test(s))
          return <a key={i} className="anc" role="button" tabIndex={0} onClick={() => onAnchor(+s.slice(2))} onKeyDown={(e) => e.key === "Enter" && onAnchor(+s.slice(2))}>{s}</a>;
        return <Fragment key={i}>{s}</Fragment>;
      })}
    </>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function Loading() {
  return <p className="note">読み込み中…</p>;
}

const fullCache = new Map<string, string>();

/** Full-size picture of a stored photo. Photos never change, so a copy on the device is always good. */
async function loadFull(id: string) {
  const hit = fullCache.get(id);
  if (hit) return hit;
  const r = doc(fb().db, "images", id);
  let snap;
  try {
    snap = await getDocFromCache(r);
  } catch {
    snap = await getDoc(r);
  }
  const data = snap.exists() ? (snap.data().data as string) : "";
  if (data.startsWith("data:image/")) fullCache.set(id, data);
  return data;
}

/**
 * Shows the small thumbnail at once, then swaps in the full picture.
 * With full = false only the thumbnail is shown (lists).
 */
export function Photo({ img, alt, className, style, full = true }: {
  img: Image; alt: string; className?: string; style?: React.CSSProperties; full?: boolean;
}) {
  const [src, setSrc] = useState(() => (full && fullCache.get(img.id)) || img.thumb);
  useEffect(() => {
    if (!full) return;
    let live = true;
    loadFull(img.id).then((d) => { if (live && d) setSrc(d); }, () => {});
    return () => { live = false; };
  }, [img.id, full]);
  const safe = src.startsWith("data:image/") ? src : "";
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={safe} alt={alt} className={className} style={style} loading="lazy" />;
}

/** Shown when a list could not be read (offline, quota used up, no permission). */
export function LoadError({ code }: { code?: string | null }) {
  if (!code) return null;
  const msg = code === "resource-exhausted"
    ? "今日の無料利用枠を使い切ったため、データを読み込めません。日本時間の夕方ごろに枠がリセットされます。"
    : code === "permission-denied"
      ? "データを読む権限がありません。部員登録が済んでいるか確認してください。"
      : "データを読み込めませんでした。通信状況を確認して、開き直してください。";
  return <div className="warn">{msg}</div>;
}
