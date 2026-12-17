"use client";

import { deleteDoc, doc, updateDoc } from "firebase/firestore";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useData } from "@/components/DataProvider";
import { useToast } from "@/components/Toast";
import { Empty, GChip, Linkify, Loading, StChip } from "@/components/ui";
import { lendPlanGear, reportReturn, toggleJoin } from "@/lib/actions";
import { fb } from "@/lib/firebase";
import { errMsg, fday, fdt, lsGet, lsSet, overdue, planText, range } from "@/lib/util";

export default function PlanPage() {
  const { id } = useParams<{ id: string }>();
  return <PlanDetail key={id} id={id} />;
}

function PlanDetail({ id }: { id: string }) {
  const { plans, gear, members, loaded } = useData();
  const { profile } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState<string[]>(() => lsGet(`tk-ck-${id}`, []));
  const p = plans.find((x) => x.id === id);

  if (!p) return loaded.plans
    ? <Empty>この計画は見つかりません（削除された可能性があります）。<br /><br /><Link className="btn" href="/plans">計画一覧へ</Link></Empty>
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
  const parts = p.participants ?? [];
  const joined = parts.some((x) => x.uid === profile?.uid);
  const linked = p.gear.some((r) => gear.some((g) => g.id === r.gearId));
  const rep = p.report?.returnedAt;
  const member = (uid?: string) => members.find((m) => m.uid === uid);

  const toggleCheck = (t: string, on: boolean) => {
    const next = on ? [...checked, t] : checked.filter((x) => x !== t);
    setChecked(next);
    lsSet(`tk-ck-${id}`, next);
  };

  return (
    <>
      <p><Link href="/plans">← 活動計画</Link></p>
      {overdue(p) && <div className="warn">⚠ 下山連絡の期限（{fdt(p.returnBy)}）を過ぎています。メンバーの安否を確認してください。</div>}
      <div className="chips"><span className="chip">{p.type}</span><StChip s={p.status} /></div>
      <h2 className="title">{p.title || "無題の計画"}</h2>
      <div className="row" style={{ marginBottom: 18 }}>
        <Link className="btn pri" href={`/plans/${p.id}/edit`}>編集</Link>
        <button className="btn" onClick={() => navigator.clipboard.writeText(planText(p)).then(() => toast("計画書をコピーしました"), () => toast("コピーできませんでした"))}>計画書をテキストでコピー</button>
        <Link className="btn" href={`/plans/new?from=${p.id}`}>複製して新しい計画に</Link>
        <button className="btn ghost bad" disabled={busy} onClick={() => {
          if (!confirm(`「${p.title}」を削除しますか？この操作は取り消せません。`)) return;
          act(async () => { await deleteDoc(doc(fb().db, "plans", p.id)); router.replace("/plans"); }, "削除しました");
        }}>削除</button>
      </div>

      <div className="split">
        <div>
          <dl className="dl box">
            <dt>期間</dt><dd>{range(p)}</dd>
            <dt>山域・場所</dt><dd>{p.area || "—"}</dd>
            <dt>リーダー</dt><dd>{p.leader || "—"}</dd>
            {p.memo && <><dt>概要</dt><dd className="pw"><Linkify text={p.memo} /></dd></>}
          </dl>
          {p.sections.length ? p.sections.map((s, i) => (
            <section className="sec" key={i}>
              <h3>{s.title || "項目"}</h3>
              {s.body && <div className="pw"><Linkify text={s.body} /></div>}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {s.img && <img src={s.img.url} alt={`${s.title}の画像`} loading="lazy" />}
            </section>
          )) : <Empty>地図・リスク・緊急連絡体制などの項目は「編集」から追加できます。</Empty>}
        </div>

        <aside>
          <div className="box safe">
            <h3>下山連絡</h3>
            <dl className="dl">
              <dt>連絡期限</dt><dd>{p.returnBy ? fdt(p.returnBy) : "未設定"}</dd>
              <dt>状態</dt>
              <dd>{rep ? `下山済（${fdt(rep)}${p.report?.by ? ` · ${p.report.by}` : ""}）` : overdue(p) ? <b style={{ color: "var(--bad)" }}>期限超過・連絡なし</b> : "未連絡"}</dd>
            </dl>
            <div className="row" style={{ marginTop: 10 }}>
              {rep
                ? <button className="btn sm" disabled={busy} onClick={() => confirm("下山報告を取り消しますか？") && act(() => reportReturn(p, null))}>下山報告を取り消す</button>
                : <button className="btn pri" disabled={busy} onClick={() => act(() => reportReturn(p, profile?.name ?? ""), "下山報告を記録しました")}>全員下山しました</button>}
              {p.status !== "実施中" && !rep && (
                <button className="btn sm" disabled={busy} onClick={() => act(() => updateDoc(doc(fb().db, "plans", p.id), { status: "実施中" }))}>実施中にする</button>
              )}
            </div>
          </div>

          <div className="box">
            <h3>参加者 <span className="meta">{parts.length}名</span></h3>
            <ul className="plain kv">
              {parts.length ? parts.map((x, i) => {
                const m = member(x.uid);
                return <li key={i}><span>{x.name}{m && <span className="meta">（{m.grade}・{m.campus}）</span>}</span><span className="meta">{x.role}</span></li>;
              }) : <li className="note">まだいません</li>}
            </ul>
            {profile && (
              <div style={{ marginTop: 10 }}>
                <button className={`btn sm ${joined ? "" : "pri"}`} disabled={busy} onClick={() => act(async () => {
                  const j = await toggleJoin(profile, p);
                  toast(j ? "参加を表明しました。部員に通知しました" : "参加を取り消しました");
                })}>{joined ? "参加を取り消す" : "この活動に参加する"}</button>
              </div>
            )}
          </div>

          <div className="box">
            <h3>部から持っていく装備</h3>
            <ul className="plain kv">
              {p.gear.length ? p.gear.map((r, i) => {
                const g = gear.find((x) => x.id === r.gearId);
                return (
                  <li key={i}>
                    <span>{g ? <Link href={`/gear/${g.id}`}>{r.name || g.name}</Link> : r.name} ×{r.qty || 1}</span>
                    {g && <GChip s={g.status} />}
                  </li>
                );
              }) : <li className="note">登録なし</li>}
            </ul>
            {linked && (
              <div className="row" style={{ marginTop: 10 }}>
                <button className="btn sm" disabled={busy} onClick={() => act(async () => toast(`${await lendPlanGear(p, gear, true)}件を貸出中にしました`))}>まとめて貸出中にする</button>
                <button className="btn sm" disabled={busy} onClick={() => act(async () => toast(`${await lendPlanGear(p, gear, false)}件を返却しました`))}>まとめて返却</button>
              </div>
            )}
          </div>

          <div className="box">
            <h3>個人の持ち物</h3>
            {p.personal.length ? (
              <>
                {p.personal.map((t, i) => (
                  <label className="ck" key={i}>
                    <input type="checkbox" checked={checked.includes(t)} onChange={(e) => toggleCheck(t, e.target.checked)} />
                    <span>{t}</span>
                  </label>
                ))}
                <p className="note">チェックはこの端末だけに保存されます。</p>
              </>
            ) : <p className="note">登録なし</p>}
          </div>
          {p.updatedAt && <p className="note">最終更新 {fday(p.updatedAt)}</p>}
        </aside>
      </div>
    </>
  );
}
