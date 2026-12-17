"use client";

import Link from "next/link";
import { Empty, GearBadges, LoadError, Loading, PlanCard } from "@/components/ui";
import { useActivePlans, useGearInspectionDue, useGearOut, useThreads } from "@/lib/queries";
import type { Gear } from "@/lib/types";
import { ago, fdt, inspDue, isPast, overdue } from "@/lib/util";

export default function Home() {
  const plans = useActivePlans();
  const out = useGearOut();
  const due = useGearInspectionDue();
  const threads = useThreads(8);

  const late = (plans.data ?? []).filter(overdue);
  const upcoming = (plans.data ?? [])
    .filter((p) => !isPast(p))
    .sort((a, b) => (a.start || "9").localeCompare(b.start || "9"))
    .slice(0, 5);
  const attention = [...(out.data ?? []), ...(due.data ?? [])]
    .filter((g, i, a) => a.findIndex((x) => x.id === g.id) === i && g.status !== "廃棄")
    .slice(0, 8) as Gear[];

  return (
    <>
      <LoadError code={plans.error || out.error || threads.error} />
      {late.map((p) => (
        <div className="warn" key={p.id}>
          ⚠ 下山連絡がありません：<Link href={`/plans/${p.id}`}>{p.title}</Link>（期限 {fdt(p.returnBy)}）。留守本部は緊急連絡体制に沿って確認してください。
        </div>
      ))}
      <div className="bar">
        <Link className="btn pri" href="/plans/new">＋ 活動計画を作る</Link>
        <Link className="btn" href="/gear/new">＋ 装備を登録</Link>
        <Link className="btn" href="/board#new">スレを立てる</Link>
      </div>
      <div className="home">
        <section>
          <h2>これからの活動 <Link href="/plans">すべて見る</Link></h2>
          <div className="list">
            {!plans.data ? <Loading /> : upcoming.length ? upcoming.map((p) => <PlanCard key={p.id} p={p} />) : <Empty>予定されている活動はありません。</Empty>}
          </div>
        </section>
        <section>
          <h2>装備の注意 <Link href="/gear">装備一覧</Link></h2>
          <div className="list">
            {!out.data || !due.data ? <Loading /> : attention.length ? attention.map((g) => (
              <Link className="card" key={g.id} href={`/gear/${g.id}`}>
                <GearBadges g={g} />
                <h3>{g.name}</h3>
                <div className="meta">
                  {g.status === "貸出中" && g.borrower ? `貸出先：${g.borrower}` : inspDue(g) ? `点検予定日：${g.nextInspect}` : g.location}
                </div>
              </Link>
            )) : <Empty>貸出中・要点検の装備はありません。</Empty>}
          </div>
        </section>
        <section>
          <h2>掲示板の新着 <Link href="/board">掲示板へ</Link></h2>
          {!threads.data ? <Loading /> : threads.data.length ? threads.data.map((t, i) => (
            <Link className="th" key={t.id} href={`/board/${t.id}`}>
              <span className="n">{i + 1}:</span>
              <span className="t">{t.title} <b>({t.count || 1})</b></span>
              <span className="n">{ago(t.lastAt || t.createdAt)}</span>
            </Link>
          )) : <Empty>まだスレッドがありません。</Empty>}
        </section>
      </div>
    </>
  );
}
