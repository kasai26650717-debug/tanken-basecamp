"use client";

import { collection, limit, onSnapshot, orderBy, query } from "firebase/firestore";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { useData } from "@/components/DataProvider";
import { useToast } from "@/components/Toast";
import { Empty, Linkify, Loading } from "@/components/ui";
import { deletePost, deleteThread, replyThread, uploadImage } from "@/lib/actions";
import { fb } from "@/lib/firebase";
import { DEFAULT_NAME, type Post } from "@/lib/types";
import { ago, errMsg, f2ch, lsGet, lsSet } from "@/lib/util";

const MAX = 1000;

export default function ThreadPage() {
  const { id } = useParams<{ id: string }>();
  const { threads, loaded } = useData();
  const { profile } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [hl, setHl] = useState(0);
  // Rendered only in the browser (the Shell waits for sign-in), so localStorage is safe here.
  const [name, setName] = useState(() => lsGet("tk-name", ""));
  const [body, setBody] = useState("");
  const [sage, setSage] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const t = threads.find((x) => x.id === id);

  useEffect(() => {
    const q = query(collection(fb().db, "threads", id, "posts"), orderBy("at"), limit(MAX));
    return onSnapshot(q, (s) => setPosts(s.docs.map((d) => ({ ...(d.data() as Post), id: d.id }))), (e) => {
      console.error(e);
      setPosts([]);
    });
  }, [id]);

  const jump = (n: number) => {
    const el = document.getElementById(`r${n}`);
    if (!el) return;
    el.scrollIntoView({ block: "center" });
    setHl(n);
    setTimeout(() => setHl(0), 1800);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !body.trim()) return toast("本文を入力してください");
    setBusy(true);
    try {
      const img = file ? await uploadImage(file, profile.uid) : null;
      lsSet("tk-name", name.trim());
      await replyThread(profile, id, name.trim() || DEFAULT_NAME, body.trim(), img, sage);
      setBody("");
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      setTimeout(() => document.querySelector(".post:last-child")?.scrollIntoView({ block: "center" }), 300);
    } catch (err) {
      toast(errMsg(err));
    }
    setBusy(false);
  };

  if (!t && loaded.threads) return <Empty>このスレッドは見つかりません（削除された可能性があります）。<br /><br /><Link className="btn" href="/board">掲示板へ</Link></Empty>;
  if (!t || !posts) return <Loading />;

  const full = posts.length >= MAX;
  const mine = t.uid === profile?.uid;

  return (
    <>
      <p><Link href="/board">← 掲示板に戻る</Link></p>
      <h2 className="title" style={{ fontSize: "clamp(22px,3.6vw,32px)" }}>{t.title}</h2>
      <div className="row" style={{ marginBottom: 12 }}>
        <span className="meta">{posts.length} レス · 最終 {ago(t.lastAt || t.createdAt)}</span>
        {mine && (
          <button className="btn sm ghost bad" disabled={busy} onClick={async () => {
            if (!confirm("このスレッドを削除しますか？すべての書き込みが消えます。")) return;
            setBusy(true);
            try {
              await deleteThread(id);
              toast("スレッドを削除しました");
              router.replace("/board");
            } catch (err) {
              toast(errMsg(err));
              setBusy(false);
            }
          }}>スレッドを削除</button>
        )}
      </div>

      <div className="posts">
        {posts.map((p, i) => (
          <article className={`post ${hl === i + 1 ? "hl" : ""}`} id={`r${i + 1}`} key={p.id}>
            <div className="ph2">
              <b>{i + 1}</b>
              <span>名前：<span className="nm">{p.name || DEFAULT_NAME}</span></span>
              <span>{f2ch(p.at)}</span>
              <span>ID:{p.idh}</span>
              {p.uid === profile?.uid && !p.deleted && (
                <button className="btn sm ghost" onClick={() => confirm("この書き込みを削除しますか？「あぼーん」と表示されます。") && deletePost(id, p.id).catch((e) => toast(errMsg(e)))}>削除</button>
              )}
            </div>
            {p.deleted ? <div className="pw abon">あぼーん</div> : (
              <>
                <div className="pw"><Linkify text={p.body} onAnchor={jump} /></div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.img && <img className="pimg" src={p.img.url} alt="添付画像" loading="lazy" style={{ maxHeight: 360 }} />}
              </>
            )}
          </article>
        ))}
      </div>

      <form className="form" onSubmit={submit} style={{ maxWidth: 760 }}>
        <div className="row">
          <label className="f" style={{ flex: "1 1 200px" }}>名前<input id="r-name" maxLength={30} placeholder={DEFAULT_NAME} value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="ck" style={{ alignSelf: "end" }}><input type="checkbox" id="r-sage" checked={sage} onChange={(e) => setSage(e.target.checked)} /><span style={{ textDecoration: "none", color: "inherit" }}>sage（スレを上げない）</span></label>
        </div>
        <label className="f">本文　<span className="note">「&gt;&gt;番号」でレスにアンカー</span><textarea id="r-body" required value={body} onChange={(e) => setBody(e.target.value)} /></label>
        <label className="f">画像（任意）<input ref={fileRef} id="r-img" type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
        <div className="row">
          <button className="btn pri" disabled={busy || full}>書き込む</button>
          {full && <span className="note">このスレッドは{MAX}を超えました。新しいスレッドを立ててください。</span>}
        </div>
      </form>
    </>
  );
}
