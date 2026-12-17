"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { Empty, LoadError, Loading } from "@/components/ui";
import { useAllPlans, useMembers } from "@/lib/queries";
import { CAMPUSES, GRADES } from "@/lib/types";
import { fday } from "@/lib/util";

export default function MembersPage() {
  const { data, error } = useMembers();
  const members = data ?? [];
  const plans = useAllPlans().data ?? [];
  const { profile } = useAuth();
  const [campus, setCampus] = useState("");
  const list = members
    .filter((m) => !campus || m.campus === campus)
    .sort((a, b) => GRADES.indexOf(a.grade as never) - GRADES.indexOf(b.grade as never) || a.name.localeCompare(b.name, "ja"));
  const joinedCount = (uid: string) => plans.filter((p) => p.participants?.some((x) => x.uid === uid)).length;

  return (
    <>
      <div className="bar">
        <h2>部員 <span className="meta">{members.length}名</span></h2>
        <Link className="btn" href="/profile">自分のプロフィールを編集</Link>
      </div>
      <div className="bar">
        <select id="m-campus" value={campus} onChange={(e) => setCampus(e.target.value)} style={{ width: "auto" }} aria-label="キャンパスで絞り込み">
          <option value="">すべてのキャンパス</option>
          {CAMPUSES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <LoadError code={error} />
      {!data ? <Loading /> : list.length === 0 ? <Empty>該当する部員はいません。</Empty> : (
        <table>
          <thead><tr><th>名前</th><th>学年</th><th>キャンパス</th><th className="hide-sm">参加した活動</th><th className="hide-sm">登録日</th></tr></thead>
          <tbody>
            {list.map((m) => (
              <tr key={m.uid}>
                <td><b>{m.name}</b>{m.uid === profile?.uid && <span className="chip b" style={{ marginLeft: 8 }}>あなた</span>}</td>
                <td>{m.grade}</td>
                <td>{m.campus}</td>
                <td className="hide-sm">{joinedCount(m.uid)}件</td>
                <td className="meta hide-sm">{fday(m.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
