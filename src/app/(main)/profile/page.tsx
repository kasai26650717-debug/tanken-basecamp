"use client";

import ProfileForm from "@/components/ProfileForm";

export default function ProfilePage() {
  return (
    <div style={{ maxWidth: 560 }}>
      <h2 className="title">プロフィール</h2>
      <ProfileForm isNew={false} />
    </div>
  );
}
