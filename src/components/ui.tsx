"use client";

import Link from "next/link";
import { Fragment } from "react";
import type { Gear, Plan } from "@/lib/types";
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
