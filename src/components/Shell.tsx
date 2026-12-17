"use client";

import { signOut } from "firebase/auth";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { markRead } from "@/lib/actions";
import { fb } from "@/lib/firebase";
import { ago } from "@/lib/util";
import { useAuth } from "./AuthProvider";
import DataProvider, { useData } from "./DataProvider";
import { useToast } from "./Toast";

const TABS = [
  ["/", "ホーム", null],
  ["/plans", "活動計画", "plans"],
  ["/gear", "装備", "gear"],
  ["/board", "掲示板", "threads"],
  ["/members", "部員", "members"],
] as const;

/** Signed-in frame: sends visitors to login or onboarding, then shows the app. */
export default function Shell({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (user === null) router.replace("/login");
    else if (user && profile === null) router.replace("/onboarding");
  }, [user, profile, router]);

  if (!user || !profile) return <Header />;
  return (
    <DataProvider>
      <Header signedIn />
      <Tabs />
      <main>
        <DataError />
        {children}
      </main>
    </DataProvider>
  );
}

export function Header({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <header className="hd">
      <svg viewBox="0 0 1200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="none" stroke="#fff" strokeOpacity=".13" strokeWidth="1.5">
        <path d="M760 120c40-70 150-90 230-60s120 90 70 130-180 40-250 20-90-40-50-90z" />
        <path d="M800 120c30-45 110-60 170-40s85 60 50 85-130 25-180 12-65-27-40-57z" />
        <path d="M840 118c20-25 70-35 110-22s55 35 30 50-85 15-115 6-40-16-25-34z" />
        <path d="M880 116c10-12 35-16 55-10s27 17 15 24-42 7-57 3-20-8-13-17z" stroke="#4cc27f" strokeOpacity=".7" />
        <path d="M700 130c30-110 230-150 360-100s170 140 90 190" />
        <path d="M640 140c20-150 300-210 470-150s230 180 120 240" />
        <path d="M-20 160c120-60 260-30 360-70s180-80 260-20" />
        <path d="M-20 190c140-50 280-20 390-60s200-70 300 0" />
        <path d="M60 40c60-30 140-10 160 20s-40 50-100 40-100-40-60-60z" />
      </svg>
      <div className="hin">
        <Link href="/" className="logo"><h1>探検部 <b>ベースキャンプ</b></h1></Link>
        <p>活動計画・装備管理・掲示板</p>
        {signedIn && <UserMenu />}
      </div>
    </header>
  );
}

function Tabs() {
  const path = usePathname();
  const d = useData();
  return (
    <nav className="tabs">
      <div>
        {TABS.map(([href, label, key]) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          const n = key ? d[key].length : 0;
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}>
              {label} {n > 0 && <small>{n}</small>}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function UserMenu() {
  const { profile } = useAuth();
  const [open, setOpen] = useState(false);
  const router = useRouter();
  return (
    <div className="um">
      <Bell />
      <div className="pop-wrap">
        <button className="btn sm dark" onClick={() => setOpen(!open)} aria-expanded={open}>
          {profile?.name}
        </button>
        {open && (
          <div className="pop" onClick={() => setOpen(false)}>
            <p className="note" style={{ margin: "0 0 8px" }}>{profile?.grade}・{profile?.campus}</p>
            <Link className="btn sm" href="/profile">プロフィールを編集</Link>
            <button className="btn sm" onClick={async () => { await signOut(fb().auth); router.replace("/login"); }}>ログアウト</button>
          </div>
        )}
      </div>
    </div>
  );
}

function Bell() {
  const { profile } = useAuth();
  const { notices, loaded } = useData();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [hl, setHl] = useState(0); // read mark as it was when the panel opened
  const seen = useRef<Set<string> | null>(null);
  const lastRead = profile?.lastReadAt ?? 0;
  const mine = (n: { actorUid: string }) => n.actorUid === profile?.uid;
  const unread = notices.filter((n) => n.createdAt > lastRead && !mine(n)).length;

  // Pop a toast for notifications that arrive while the app is open.
  useEffect(() => {
    if (!loaded.notices) return;
    if (!seen.current) {
      seen.current = new Set(notices.map((n) => n.id));
      return;
    }
    for (const n of notices) {
      if (seen.current.has(n.id)) continue;
      seen.current.add(n.id);
      if (!mine(n)) toast(`🔔 ${n.text}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notices, loaded.notices]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next) setHl(lastRead);
    if (next && unread && profile) markRead(profile.uid).catch(() => {});
  };

  return (
    <div className="pop-wrap">
      <button className="btn sm dark bell" onClick={toggle} aria-expanded={open} aria-label={`通知${unread ? `（未読${unread}件）` : ""}`}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" /></svg>
        {unread > 0 && <span className="dot">{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && (
        <div className="pop wide" onClick={() => setOpen(false)}>
          <b>通知</b>
          {notices.length === 0 && <p className="note">まだ通知はありません。</p>}
          <ul className="plain notices">
            {notices.map((n) => (
              <li key={n.id} className={n.createdAt > hl && !mine(n) ? "new" : ""}>
                <Link href={n.link}>{n.text}</Link>
                <span className="note">{ago(n.createdAt)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function DataError() {
  const { error } = useData();
  if (!error) return null;
  return <div className="warn">データを読み込めませんでした（{error}）。時間をおいて開き直してください。</div>;
}
