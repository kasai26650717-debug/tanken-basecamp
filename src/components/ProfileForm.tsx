"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveProfile } from "@/lib/actions";
import { CAMPUSES, GRADES } from "@/lib/types";
import { errMsg } from "@/lib/util";
import { useAuth } from "./AuthProvider";
import { useToast } from "./Toast";

function Options({ name, list, value, set }: { name: string; list: readonly string[]; value: string; set: (v: string) => void }) {
  return (
    <div className="opts" role="radiogroup">
      {list.map((v) => (
        <label key={v}>
          <input type="radio" name={name} value={v} checked={value === v} onChange={() => set(v)} required />
          <span>{v}</span>
        </label>
      ))}
    </div>
  );
}

/** First-time registration (name, grade, campus) and later profile edits. */
export default function ProfileForm({ isNew }: { isNew: boolean }) {
  const { user, profile } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(profile?.name ?? user?.displayName ?? "");
  const [grade, setGrade] = useState(profile?.grade ?? "");
  const [campus, setCampus] = useState(profile?.campus ?? "");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!name.trim() || !grade || !campus) return toast("名前・学年・キャンパスをすべて入力してください");
    setBusy(true);
    try {
      await saveProfile(user.uid, { name: name.trim(), grade, campus }, isNew);
      toast(isNew ? "部員登録が完了しました" : "プロフィールを更新しました");
      router.replace("/");
    } catch (err) {
      toast(errMsg(err));
      setBusy(false);
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      <label className="f">名前（部内で呼ばれている名前）
        <input id="name" maxLength={40} required value={name} onChange={(e) => setName(e.target.value)} placeholder="例：山田 太郎" />
      </label>
      <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 6 }}>
        <legend className="f" style={{ fontSize: 14, fontWeight: 700, color: "var(--mut)", marginBottom: 6 }}>学年</legend>
        <Options name="grade" list={GRADES} value={grade} set={setGrade} />
      </fieldset>
      <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 6 }}>
        <legend className="f" style={{ fontSize: 14, fontWeight: 700, color: "var(--mut)", marginBottom: 6 }}>キャンパス</legend>
        <Options name="campus" list={CAMPUSES} value={campus} set={setCampus} />
      </fieldset>
      <button className="btn pri" disabled={busy}>{isNew ? "部員として登録する" : "保存する"}</button>
      {!isNew && <button type="button" className="btn" onClick={() => router.back()}>キャンセル</button>}
    </form>
  );
}
