"use client";

import Link from "next/link";
import { useState } from "react";
import { useData } from "@/components/DataProvider";
import { Empty, GearBadges, Loading } from "@/components/ui";
import { GEAR_CATS, GEAR_STATUS } from "@/lib/types";

export default function GearPage() {
  const { gear, loaded } = useData();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [st, setSt] = useState("");
  const qq = q.trim().toLowerCase();
  const L = gear.filter((g) =>
    (!cat || g.category === cat) && (!st || (g.status || "使用可") === st) &&
    (!qq || [g.name, g.location, g.owner, g.notes, g.borrower].join(" ").toLowerCase().includes(qq)));
  const groups = GEAR_CATS.map((k) => [k, L.filter((g) => (g.category || "その他") === k)] as const).filter(([, a]) => a.length);

  return (
    <>
      <div className="bar">
        <h2>装備</h2>
        <Link className="btn pri" href="/gear/new">＋ 装備を登録</Link>
      </div>
      <div className="bar">
        <input id="g-q" type="search" placeholder="名前・保管場所・所有者で検索" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: "1 1 240px" }} />
        <select id="g-cat" value={cat} onChange={(e) => setCat(e.target.value)} style={{ width: "auto" }} aria-label="分類">
          <option value="">すべての分類</option>
          {GEAR_CATS.map((s) => <option key={s}>{s}</option>)}
        </select>
        <select id="g-st" value={st} onChange={(e) => setSt(e.target.value)} style={{ width: "auto" }} aria-label="状態">
          <option value="">すべての状態</option>
          {GEAR_STATUS.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      {!loaded.gear ? <Loading /> : gear.length === 0 ? (
        <Empty>まだ装備が登録されていません。<br /><br /><Link className="btn pri" href="/gear/new">最初の装備を登録</Link></Empty>
      ) : groups.length === 0 ? <Empty>該当する装備はありません。</Empty> : groups.map(([k, a]) => (
        <section key={k}>
          <h3 style={{ margin: "18px 0 10px" }}>{k} <span className="meta">{a.length}</span></h3>
          <div className="grid">
            {a.map((g) => (
              <Link className="card" key={g.id} href={`/gear/${g.id}`}>
                <div className="thumb">
                  {g.photos?.[0]
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={g.photos[0].url} alt="" loading="lazy" />
                    : <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M6 8h12l-1 12H7z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>}
                </div>
                <GearBadges g={g} />
                <h3>{g.name}</h3>
                <div className="meta">数量 {g.qty}{g.unit} · {g.location || "保管場所未設定"}</div>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
