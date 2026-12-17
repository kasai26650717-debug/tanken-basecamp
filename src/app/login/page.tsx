"use client";

import {
  createUserWithEmailAndPassword, GoogleAuthProvider, sendPasswordResetEmail,
  signInWithEmailAndPassword, signInWithPopup,
} from "firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Header } from "@/components/Shell";
import { useToast } from "@/components/Toast";
import { fb } from "@/lib/firebase";
import { errMsg } from "@/lib/util";

export default function LoginPage() {
  const { user, profile } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (user && profile) router.replace("/");
    else if (user && profile === null) router.replace("/onboarding");
  }, [user, profile, router]);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setErr("");
    try {
      await fn();
    } catch (e) {
      setErr(errMsg(e));
    }
    setBusy(false);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(() => mode === "signup"
      ? createUserWithEmailAndPassword(fb().auth, email.trim(), pw)
      : signInWithEmailAndPassword(fb().auth, email.trim(), pw));
  };

  return (
    <>
      <Header />
      <div className="auth">
        <h2 className="title">{mode === "signup" ? "部員登録" : "ログイン"}</h2>
        <p className="note">探検部の活動計画・装備・掲示板を部員みんなで共有するアプリです。</p>
        <form className="form" onSubmit={submit}>
          <div className="seg" role="group" aria-label="登録かログインか">
            <button type="button" className="btn" aria-pressed={mode === "signup"} onClick={() => setMode("signup")}>新規登録</button>
            <button type="button" className="btn" aria-pressed={mode === "login"} onClick={() => setMode("login")}>ログイン</button>
          </div>
          <button type="button" className="btn" disabled={busy} onClick={() => run(() => signInWithPopup(fb().auth, new GoogleAuthProvider()))}>
            Google アカウントで{mode === "signup" ? "登録" : "ログイン"}
          </button>
          <div className="or">またはメールアドレスで</div>
          <label className="f">メールアドレス<input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
          <label className="f">パスワード{mode === "signup" && "（6文字以上）"}<input id="password" type="password" autoComplete={mode === "signup" ? "new-password" : "current-password"} required minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} /></label>
          {err && <p style={{ color: "var(--bad)", margin: 0, fontWeight: 700 }} role="alert">{err}</p>}
          <button className="btn pri" disabled={busy}>{mode === "signup" ? "登録して次へ" : "ログイン"}</button>
          {mode === "login" && (
            <button type="button" className="btn ghost sm" disabled={busy} onClick={() => {
              if (!email.trim()) return setErr("先にメールアドレスを入力してください");
              run(async () => { await sendPasswordResetEmail(fb().auth, email.trim()); toast("パスワード再設定メールを送りました"); });
            }}>パスワードを忘れた</button>
          )}
        </form>
      </div>
    </>
  );
}
