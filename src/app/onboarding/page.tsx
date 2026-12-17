"use client";

import { signOut } from "firebase/auth";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/components/AuthProvider";
import ProfileForm from "@/components/ProfileForm";
import { Header } from "@/components/Shell";
import { fb } from "@/lib/firebase";

export default function OnboardingPage() {
  const { user, profile } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (user === null) router.replace("/login");
    else if (profile) router.replace("/");
  }, [user, profile, router]);

  return (
    <>
      <Header />
      <div className="auth">
        <h2 className="title">はじめまして</h2>
        <p className="note">部員名簿に載る情報を入力してください。あとから変更できます。</p>
        {user && profile === null ? <ProfileForm isNew /> : <p className="note">読み込み中…</p>}
        {user && (
          <p className="note" style={{ marginTop: 16 }}>
            {user.email} でログイン中 · <button className="btn ghost sm" onClick={() => signOut(fb().auth)}>別のアカウントにする</button>
          </p>
        )}
      </div>
    </>
  );
}
