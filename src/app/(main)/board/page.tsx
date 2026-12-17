"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useToast } from "@/components/Toast";
import { Empty, LoadError, Loading } from "@/components/ui";
import { useThreads } from "@/lib/queries";
import { createThread, uploadImage } from "@/lib/actions";
import { DEFAULT_NAME } from "@/lib/types";
import { ago, errMsg, lsGet, lsSet } from "@/lib/util";

export default function BoardPage() {
  const { data, error } = useThreads(100);
  const threads = data ?? [];
  const { profile } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [title, setTitle] = useState("");
  // Rendered only in the browser (the Shell waits for sign-in), so localStorage is safe here.
  const [name, setName] = useState(() => lsGet("tk-name", ""));
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);


  const qq = q.trim().toLowerCase();
  const L = threads.filter((t) => !qq || t.title.toLowerCase().includes(qq));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (!title.trim() || !body.trim()) return toast("タイトルと本文を入力してください");
    setBusy(true);
    try {
      const img = file ? await uploadImage(file, profile.uid) : null;
      lsSet("tk-name", name.trim());
      const id = await createThread(profile, title.trim(), name.trim() || DEFAULT_NAME, body.trim(), img);
      router.push(`/board/${id}`);
    } catch (err) {
      toast(errMsg(err));
      setBusy(false);
    }
  };

  return (
    <>
      <div className="bar"><h2>掲示板</h2><a className="btn pri" href="#new">＋ スレッドを立てる</a></div>
      <div className="bar">
        <input id="b-q" type="search" placeholder="スレッドを検索" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: "1 1 240px" }} />
      </div>
      <LoadError code={error} />
      {!data ? <Loading /> : L.length ? L.map((t, i) => (
        <Link className="th" key={t.id} href={`/board/${t.id}`}>
          <span className="n">{i + 1}:</span>
          <span className="t">{t.title} <b>({t.count || 1})</b></span>
          <span className="n">{ago(t.lastAt || t.createdAt)}</span>
        </Link>
      )) : <Empty>{threads.length ? "該当するスレッドはありません。" : "まだスレッドがありません。下のフォームから最初のスレを立てましょう。"}</Empty>}

      <form className="form" id="new" onSubmit={submit} style={{ marginTop: 26, maxWidth: 760, scrollMarginTop: 70 }}>
        <b style={{ fontSize: 18 }}>新規スレッド作成</b>
        <label className="f">スレッドタイトル<input id="t-title" maxLength={80} required value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="f">名前（空欄で「{DEFAULT_NAME}」）<input id="t-name" maxLength={30} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="f">本文<textarea id="t-body" required value={body} onChange={(e) => setBody(e.target.value)} /></label>
        <label className="f">画像（任意）<input id="t-img" type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
        <div><button className="btn pri" disabled={busy}>スレッドを立てる</button></div>
      </form>
    </>
  );
}
