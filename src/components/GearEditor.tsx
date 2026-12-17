"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteImages, saveGear, uploadImage } from "@/lib/actions";
import { useGear } from "@/lib/queries";
import { blankGear, GEAR_CATS, GEAR_FIELDS, GEAR_STATUS, type GearDraft, type Profile } from "@/lib/types";
import { errMsg } from "@/lib/util";
import { useAuth } from "./AuthProvider";
import { useToast } from "./Toast";
import { Loading, Photo } from "./ui";

export default function GearEditor({ id }: { id?: string }) {
  const { profile } = useAuth();
  const { data: src } = useGear(id ?? null);
  if (!profile || (id && src === undefined)) return <Loading />;
  const initial = blankGear();
  if (src) for (const k of GEAR_FIELDS) if (src[k] !== undefined) (initial as Record<string, unknown>)[k] = structuredClone(src[k]);
  return <GearForm key={id ?? "new"} id={id} initial={initial} profile={profile} />;
}

function GearForm({ id, initial, profile }: { id?: string; initial: GearDraft; profile: Profile }) {
  const router = useRouter();
  const toast = useToast();
  const [d, setD] = useState<GearDraft>(initial);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState("");
  const [added, setAdded] = useState<string[]>([]); // photos uploaded in this edit
  const set = (patch: Partial<GearDraft>) => setD({ ...d, ...patch });

  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = [...files];
    for (let i = 0; i < list.length; i++) {
      setUploading(`アップロード中… ${i + 1}/${list.length}`);
      try {
        const img = await uploadImage(list[i], profile.uid);
        setD((cur) => ({ ...cur, photos: [...cur.photos, img] }));
        setAdded((a) => [...a, img.id]);
      } catch (e) {
        toast(errMsg(e));
      }
    }
    setUploading("");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!d.name.trim()) return toast("装備名を入力してください");
    setBusy(true);
    try {
      const newId = await saveGear(d, id);
      const kept = new Set(d.photos.map((p) => p.id));
      deleteImages([...initial.photos.map((p) => p.id), ...added].filter((x) => !kept.has(x)));
      toast("保存しました");
      router.replace(`/gear/${newId}`);
    } catch (err) {
      toast(errMsg(err));
      setBusy(false);
    }
  };

  return (
    <form className="ed" onSubmit={submit}>
      <div className="bar"><h2>{id ? "装備を編集" : "装備を登録"}</h2></div>
      <fieldset>
        <legend>基本情報</legend>
        <label className="f">装備名<input id="name" required value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="例：スタティックロープ 10.5mm 50m" /></label>
        <div className="fg">
          <label className="f">分類<select id="category" value={d.category} onChange={(e) => set({ category: e.target.value })}>{GEAR_CATS.map((s) => <option key={s}>{s}</option>)}</select></label>
          <label className="f">数量<input id="qty" type="number" min={0} value={d.qty} onChange={(e) => set({ qty: Number(e.target.value) })} /></label>
          <label className="f">単位<input id="unit" value={d.unit} onChange={(e) => set({ unit: e.target.value })} placeholder="本・個・張" /></label>
          <label className="f">状態<select id="gstatus" value={d.status} onChange={(e) => set({ status: e.target.value })}>{GEAR_STATUS.map((s) => <option key={s}>{s}</option>)}</select></label>
        </div>
        <div className="fg">
          <label className="f">保管場所<input id="location" value={d.location} onChange={(e) => set({ location: e.target.value })} placeholder="例：部室 棚B上段" /></label>
          <label className="f">所有者<input id="owner" value={d.owner} onChange={(e) => set({ owner: e.target.value })} placeholder="部／個人名" /></label>
          <label className="f">貸出先（貸出中のとき）<input id="borrower" value={d.borrower} onChange={(e) => set({ borrower: e.target.value })} /></label>
        </div>
        <div className="fg">
          <label className="f">購入日<input id="purchasedAt" type="date" value={d.purchasedAt} onChange={(e) => set({ purchasedAt: e.target.value })} /></label>
          <label className="f">最終点検日<input id="inspectedAt" type="date" value={d.inspectedAt} onChange={(e) => set({ inspectedAt: e.target.value })} /></label>
          <label className="f">次回点検予定<input id="nextInspect" type="date" value={d.nextInspect} onChange={(e) => set({ nextInspect: e.target.value })} /></label>
        </div>
        <label className="f">備考（使用上の注意・破損状況・付属品など）<textarea id="notes" value={d.notes} onChange={(e) => set({ notes: e.target.value })} /></label>
      </fieldset>
      <fieldset>
        <legend>写真</legend>
        <div className="ph">
          {d.photos.map((ph, i) => (
            <figure key={ph.id}>
              <Photo img={ph} alt="" full={false} />
              <button type="button" className="btn sm" onClick={() => set({ photos: d.photos.filter((_, j) => j !== i) })}>外す</button>
            </figure>
          ))}
        </div>
        <label className="f">{uploading || "写真を追加（複数選択可）"}
          <input type="file" accept="image/*" multiple disabled={!!uploading} onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} />
        </label>
      </fieldset>
      <div className="sticky">
        <button className="btn pri" disabled={busy || !!uploading}>保存する</button>
        <button type="button" className="btn" onClick={() => router.back()}>キャンセル</button>
      </div>
    </form>
  );
}
