"use client";

import Link from "next/link";
import { useState } from "react";
import { Empty, LoadError, Loading, PlanCard } from "@/components/ui";
import { useAllPlans } from "@/lib/queries";
import { PLAN_STATUS, PLAN_TYPES } from "@/lib/types";
import { isPast } from "@/lib/util";

export default function PlansPage() {
  const { data, error } = useAllPlans();
  const plans = data ?? [];
  const [q, setQ] = useState("");
  const [st, setSt] = useState("");
  const [ty, setTy] = useState("");
  const qq = q.trim().toLowerCase();
  const L = plans.filter((p) =>
    (!st || p.status === st) && (!ty || p.type === ty) &&
    (!qq || [p.title, p.area, p.leader, ...(p.participants ?? []).map((x) => x.name)].join(" ").toLowerCase().includes(qq)));
  const upcoming = L.filter((p) => !isPast(p)).sort((a, b) => (a.start || "9").localeCompare(b.start || "9"));
  const past = L.filter(isPast).sort((a, b) => (b.start || "").localeCompare(a.start || ""));

  return (
    <>
      <div className="bar">
        <h2>活動計画</h2>
        <Link className="btn pri" href="/plans/new">＋ 新しい計画</Link>
      </div>
      <div className="bar">
        <input id="p-q" type="search" placeholder="計画名・場所・参加者で検索" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: "1 1 240px" }} />
        <select id="p-st" value={st} onChange={(e) => setSt(e.target.value)} style={{ width: "auto" }} aria-label="状態">
          <option value="">すべての状態</option>
          {PLAN_STATUS.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select id="p-ty" value={ty} onChange={(e) => setTy(e.target.value)} style={{ width: "auto" }} aria-label="種別">
          <option value="">すべての種別</option>
          {PLAN_TYPES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <LoadError code={error} />
      {!data ? <Loading /> : plans.length === 0 ? (
        <Empty>まだ計画がありません。<br /><br /><Link className="btn pri" href="/plans/new">最初の計画を作る</Link></Empty>
      ) : L.length === 0 ? <Empty>該当する計画はありません。</Empty> : (
        <>
          {upcoming.length > 0 && <><h3 style={{ margin: "8px 0 10px" }}>これから・実施中</h3><div className="grid">{upcoming.map((p) => <PlanCard key={p.id} p={p} />)}</div></>}
          {past.length > 0 && <><h3 style={{ margin: "26px 0 10px" }}>過去の活動</h3><div className="grid">{past.map((p) => <PlanCard key={p.id} p={p} />)}</div></>}
        </>
      )}
    </>
  );
}
