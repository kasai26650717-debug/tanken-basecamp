"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteImages, savePlan, uploadImage } from "@/lib/actions";
import { useAllGear, useMembers, usePlan } from "@/lib/queries";
import {
  blankPlan, PERSONAL_BASE, PERSONAL_EXTRA, PLAN_FIELDS, PLAN_STATUS, PLAN_TYPES, SECTION_TEMPLATES,
  type Plan, type PlanDraft, type Profile,
} from "@/lib/types";
import { errMsg } from "@/lib/util";
import { useAuth } from "./AuthProvider";
import { useToast } from "./Toast";
import { Loading, Photo } from "./ui";

function draftFrom(p: Plan): PlanDraft {
  const d = blankPlan();
  for (const k of PLAN_FIELDS) if (p[k] !== undefined) (d as Record<string, unknown>)[k] = structuredClone(p[k]);
  return d;
}

/** `id`: edit that plan. `from`: start a new plan as a copy of that one. Neither: a blank plan. */
export default function PlanEditor({ id, from }: { id?: string; from?: string | null }) {
  const { profile } = useAuth();
  const srcId = id ?? from ?? null;
  const { data: src } = usePlan(srcId);
  if (!profile || (srcId && src === undefined)) return <Loading />;
  let initial = blankPlan(profile);
  if (src) {
    initial = draftFrom(src);
    if (!id) Object.assign(initial, {
      title: `${initial.title}（コピー）`, status: "計画中", start: "", end: "", returnBy: "",
      participants: [{ uid: profile.uid, name: profile.name, role: "L" }], leader: profile.name,
    });
  }
  // The form takes the draft once; later edits by others don't overwrite what you are typing.
  return <PlanForm key={srcId ?? "new"} id={id} initial={initial} profile={profile} />;
}

function PlanForm({ id, initial, profile }: { id?: string; initial: PlanDraft; profile: Profile }) {
  const gear = useAllGear().data ?? [];
  const members = useMembers().data ?? [];
  const [added, setAdded] = useState<string[]>([]); // photos uploaded in this edit
  const router = useRouter();
  const toast = useToast();
  const [d, setD] = useState<PlanDraft>(initial);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState<number | null>(null);

  const set = (patch: Partial<PlanDraft>) => setD({ ...d, ...patch });
  function setRow<K extends "participants" | "gear" | "sections">(k: K, i: number, patch: Partial<PlanDraft[K][number]>) {
    const arr = [...d[k]] as PlanDraft[K][number][];
    arr[i] = { ...arr[i], ...patch };
    setD({ ...d, [k]: arr });
  }
  const rm = (k: "participants" | "gear" | "sections" | "personal", i: number) =>
    setD({ ...d, [k]: (d[k] as unknown[]).filter((_, j) => j !== i) });
  const move = (i: number, dir: number) => {
    const j = i + dir;
    if (j < 0 || j >= d.sections.length) return;
    const s = [...d.sections];
    [s[i], s[j]] = [s[j], s[i]];
    set({ sections: s });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!d.title.trim()) return toast("計画名を入力してください");
    setBusy(true);
    try {
      const newId = await savePlan(profile, d, id);
      const kept = new Set(d.sections.map((s) => s.img?.id).filter(Boolean));
      // A copied plan shares the original's photos, so only an edited plan gives up its own.
      const dropped = [...(id ? initial.sections.map((s) => s.img?.id) : []), ...added].filter((x): x is string => !!x && !kept.has(x));
      deleteImages(dropped);
      toast("保存しました");
      router.replace(`/plans/${newId}`);
    } catch (err) {
      toast(errMsg(err));
      setBusy(false);
    }
  };

  const addImage = async (i: number, f?: File) => {
    if (!f) return;
    setUploading(i);
    try {
      const img = await uploadImage(f, profile.uid);
      setAdded((a) => [...a, img.id]);
      setD((cur) => {
        const s = [...cur.sections];
        s[i] = { ...s[i], img };
        return { ...cur, sections: s };
      });
    } catch (err) {
      toast(errMsg(err));
    }
    setUploading(null);
  };

  const activeGear = gear.filter((g) => g.status !== "廃棄");

  return (
    <form className="ed" onSubmit={submit}>
      <div className="bar"><h2>{id ? "計画を編集" : "新しい活動計画"}</h2></div>

      <fieldset>
        <legend>基本情報</legend>
        <label className="f">計画名<input id="title" required value={d.title} onChange={(e) => set({ title: e.target.value })} placeholder="例：秋吉台 洞窟調査合宿" /></label>
        <div className="fg">
          <label className="f">種別<select id="type" value={d.type} onChange={(e) => set({ type: e.target.value })}>{PLAN_TYPES.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="f">状態<select id="status" value={d.status} onChange={(e) => set({ status: e.target.value })}>{PLAN_STATUS.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="f">山域・場所<input id="area" value={d.area} onChange={(e) => set({ area: e.target.value })} /></label>
          <label className="f">リーダー<input id="leader" value={d.leader} onChange={(e) => set({ leader: e.target.value })} /></label>
        </div>
        <div className="fg">
          <label className="f">開始<input id="start" type="datetime-local" value={d.start} onChange={(e) => set({ start: e.target.value })} /></label>
          <label className="f">終了<input id="end" type="datetime-local" value={d.end} onChange={(e) => set({ end: e.target.value })} /></label>
          <label className="f">下山連絡の期限<input id="returnBy" type="datetime-local" value={d.returnBy} onChange={(e) => set({ returnBy: e.target.value })} /></label>
        </div>
        <p className="note" style={{ margin: 0 }}>下山連絡の期限を過ぎても「全員下山しました」が押されないと、全員のホームに警告が出ます。</p>
        <label className="f">概要・目的<textarea id="memo" style={{ minHeight: 80 }} value={d.memo} onChange={(e) => set({ memo: e.target.value })} /></label>
      </fieldset>

      <fieldset>
        <legend>参加者</legend>
        {d.participants.map((x, i) => (
          <div className="er" key={i}>
            <select className="gs" aria-label="部員から選ぶ" value={x.uid ?? ""} onChange={(e) => {
              const m = members.find((mm) => mm.uid === e.target.value);
              setRow("participants", i, m ? { uid: m.uid, name: m.name, grade: m.grade, campus: m.campus } : { uid: undefined, grade: undefined, campus: undefined });
            }}>
              <option value="">部員から選ぶ…（部外者は右に入力）</option>
              {members.map((m) => <option key={m.uid} value={m.uid}>{m.name}（{m.grade}・{m.campus}）</option>)}
            </select>
            <input aria-label="名前" placeholder="名前" value={x.name} onChange={(e) => setRow("participants", i, { name: e.target.value })} />
            <input aria-label="役割" placeholder="役割（L・SL・食料係など）" value={x.role} onChange={(e) => setRow("participants", i, { role: e.target.value })} />
            <button type="button" className="x" aria-label="削除" onClick={() => rm("participants", i)}>×</button>
          </div>
        ))}
        <div><button type="button" className="btn sm" onClick={() => set({ participants: [...d.participants, { name: "", role: "" }] })}>＋ 参加者を追加</button></div>
      </fieldset>

      <fieldset>
        <legend>部から持っていく装備</legend>
        {d.gear.map((r, i) => (
          <div className="er g" key={i}>
            <select className="gs" aria-label="装備一覧から選ぶ" value={r.gearId} onChange={(e) => {
              const g = gear.find((x) => x.id === e.target.value);
              setRow("gear", i, { gearId: e.target.value, ...(g ? { name: g.name } : {}) });
            }}>
              <option value="">一覧から選ぶ…</option>
              {activeGear.map((g) => <option key={g.id} value={g.id}>{g.name}（{g.status}・在庫{g.qty}）</option>)}
            </select>
            <input aria-label="装備名" placeholder="装備名" value={r.name} onChange={(e) => setRow("gear", i, { name: e.target.value })} />
            <input aria-label="数量" type="number" min={1} value={r.qty} onChange={(e) => setRow("gear", i, { qty: Number(e.target.value) })} />
            <button type="button" className="x" aria-label="削除" onClick={() => rm("gear", i)}>×</button>
          </div>
        ))}
        <div><button type="button" className="btn sm" onClick={() => set({ gear: [...d.gear, { gearId: "", name: "", qty: 1 }] })}>＋ 装備を追加</button></div>
      </fieldset>

      <fieldset>
        <legend>個人の持ち物リスト</legend>
        {d.personal.map((t, i) => (
          <div className="er one" key={i}>
            <input aria-label="持ち物" value={t} onChange={(e) => { const a = [...d.personal]; a[i] = e.target.value; set({ personal: a }); }} />
            <button type="button" className="x" aria-label="削除" onClick={() => rm("personal", i)}>×</button>
          </div>
        ))}
        <div className="row">
          <button type="button" className="btn sm" onClick={() => set({ personal: [...d.personal, ""] })}>＋ 持ち物を追加</button>
          <button type="button" className="btn sm" onClick={() => {
            const add = [...PERSONAL_BASE, ...(PERSONAL_EXTRA[d.type] ?? [])].filter((x) => !d.personal.includes(x));
            set({ personal: [...d.personal, ...add] });
            toast(`${add.length}件追加しました`);
          }}>基本セット＋「{d.type}」の定番を追加</button>
        </div>
      </fieldset>

      <fieldset>
        <legend>計画ごとの項目（地図・リスク・緊急連絡体制など）</legend>
        {d.sections.map((s, i) => (
          <div className="esec" key={i}>
            <div className="row">
              <input aria-label="項目名" placeholder="項目名" value={s.title} onChange={(e) => setRow("sections", i, { title: e.target.value })} style={{ flex: "1 1 200px" }} />
              <button type="button" className="x" aria-label="上へ" onClick={() => move(i, -1)}>↑</button>
              <button type="button" className="x" aria-label="下へ" onClick={() => move(i, 1)}>↓</button>
              <button type="button" className="x" aria-label="項目を削除" onClick={() => rm("sections", i)}>×</button>
            </div>
            <textarea aria-label="内容" value={s.body} onChange={(e) => setRow("sections", i, { body: e.target.value })} />
            {s.img ? (
              <div className="ph"><figure>
                <Photo img={s.img} alt="" full={false} />
                <button type="button" className="btn sm" onClick={() => setRow("sections", i, { img: null })}>画像を外す</button>
              </figure></div>
            ) : (
              <label className="f">{uploading === i ? "アップロード中…" : "画像（地図・ルート図など）"}
                <input type="file" accept="image/*" disabled={uploading !== null} onChange={(e) => addImage(i, e.target.files?.[0])} />
              </label>
            )}
          </div>
        ))}
        <div className="row">
          <span className="note">テンプレートから追加：</span>
          {Object.keys(SECTION_TEMPLATES).map((k) => (
            <button type="button" key={k} className="btn sm" onClick={() => set({ sections: [...d.sections, { title: k, body: SECTION_TEMPLATES[k], img: null }] })}>{k}</button>
          ))}
          <button type="button" className="btn sm pri" onClick={() => set({ sections: [...d.sections, { title: "", body: "", img: null }] })}>＋ 自由な項目</button>
        </div>
      </fieldset>

      <div className="sticky">
        <button className="btn pri" disabled={busy || uploading !== null}>保存する</button>
        <button type="button" className="btn" onClick={() => router.back()}>キャンセル</button>
      </div>
    </form>
  );
}
