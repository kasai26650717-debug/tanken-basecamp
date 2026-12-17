"use client";

import { deleteDoc, doc, updateDoc } from "firebase/firestore";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useData } from "@/components/DataProvider";
import { useToast } from "@/components/Toast";
import { Empty, GearBadges, Linkify, Loading } from "@/components/ui";
import { addGearLog, removeGearLog } from "@/lib/actions";
import { fb } from "@/lib/firebase";
import { errMsg, fday, inspDue, isPast, today } from "@/lib/util";

export default function GearDetail() {
  const { id } = useParams<{ id: string }>();
  const { gear, plans, loaded } = useData();
  const { profile } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [logDate, setLogDate] = useState(today());
  const [logText, setLogText] = useState("");
  const g = gear.find((x) => x.id === id);

  if (!g) return loaded.gear
    ? <Empty>この装備は見つかりません。<br /><br /><Link className="btn" href="/gear">装備一覧へ</Link></Empty>
    : <Loading />;

  const act = async (fn: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    try {
      await fn();
      if (done) toast(done);
    } catch (e) {
      toast(errMsg(e));
    }
    setBusy(false);
  };
  const used = plans.filter((p) => p.gear?.some((r) => r.gearId === g.id) && !isPast(p));
  const log = [...(g.log ?? [])].sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);

  return (
    <>
      <p><Link href="/gear">← 装備一覧</Link></p>
      <div className="split">
        <div>
          {g.photos?.length ? (
            <>
              <div className="gal" tabIndex={0} aria-label="写真">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {g.photos.map((ph, i) => <img key={i} src={ph.url} alt={`${g.name}の写真 ${i + 1}`} />)}
              </div>
              {g.photos.length > 1 && <p className="note">横にスクロールして {g.photos.length} 枚の写真を見られます</p>}
            </>
          ) : <Empty>写真はまだありません。「編集」から追加できます。</Empty>}

          {g.notes && <section className="sec"><h3>備考</h3><div className="pw"><Linkify text={g.notes} /></div></section>}

          <section className="sec">
            <h3>点検・使用記録</h3>
            {log.length ? (
              <ul className="plain kv">
                {log.map((l) => (
                  <li key={l.at}>
                    <span><b>{l.date}</b>　{l.text}{l.by && <span className="meta">（{l.by}）</span>}</span>
                    <button className="btn sm ghost" aria-label="記録を削除" disabled={busy} onClick={() => confirm("この記録を削除しますか？") && act(() => removeGearLog(g, l.at))}>×</button>
                  </li>
                ))}
              </ul>
            ) : <p className="note">記録はまだありません。</p>}
            <form className="form" style={{ marginTop: 14 }} onSubmit={(e) => {
              e.preventDefault();
              if (!logText.trim()) return toast("内容を入力してください");
              act(async () => { await addGearLog(g, logDate || today(), logText.trim(), profile?.name ?? ""); setLogText(""); });
            }}>
              <b>記録を追加</b>
              <div className="row">
                <input id="log-date" type="date" value={logDate} onChange={(e) => setLogDate(e.target.value)} style={{ width: "auto" }} aria-label="日付" />
                <input id="log-text" value={logText} onChange={(e) => setLogText(e.target.value)} placeholder="例：点検OK／〇〇山行で使用／外皮に擦れあり" style={{ flex: "1 1 220px" }} aria-label="内容" />
                <button className="btn" disabled={busy}>追加</button>
              </div>
              <p className="note" style={{ margin: 0 }}>「点検」を含む記録を追加すると最終点検日も更新されます。</p>
            </form>
          </section>
        </div>

        <aside>
          <GearBadges g={g} />
          {inspDue(g) && <p className="note" style={{ color: "var(--bad)" }}>点検予定日を過ぎています</p>}
          <h2 className="title">{g.name}</h2>
          <div className="row" style={{ marginBottom: 14 }}>
            <Link className="btn pri" href={`/gear/${g.id}/edit`}>編集</Link>
            {g.status === "貸出中" && <button className="btn" disabled={busy} onClick={() => act(() => updateDoc(doc(fb().db, "gear", g.id), { status: "使用可", borrower: "" }), "返却しました")}>返却</button>}
            <button className="btn ghost bad" disabled={busy} onClick={() => {
              if (!confirm(`「${g.name}」を削除しますか？点検記録も消えます。`)) return;
              act(async () => { await deleteDoc(doc(fb().db, "gear", g.id)); router.replace("/gear"); }, "削除しました");
            }}>削除</button>
          </div>
          <dl className="dl box">
            <dt>分類</dt><dd>{g.category}</dd>
            <dt>数量</dt><dd>{g.qty} {g.unit}</dd>
            <dt>保管場所</dt><dd>{g.location || "—"}</dd>
            <dt>所有者</dt><dd>{g.owner || "—"}</dd>
            {g.status === "貸出中" && <><dt>貸出先</dt><dd>{g.borrower || "—"}</dd></>}
            <dt>購入日</dt><dd>{g.purchasedAt || "—"}</dd>
            <dt>最終点検</dt><dd>{g.inspectedAt || "—"}</dd>
            <dt>次回点検</dt><dd>{g.nextInspect || "—"}</dd>
          </dl>
          {used.length > 0 && (
            <div className="box">
              <h3>この装備を使う予定の活動</h3>
              <ul className="plain kv">
                {used.map((p) => <li key={p.id}><Link href={`/plans/${p.id}`}>{p.title}</Link><span className="meta">{fday(p.start)}</span></li>)}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
