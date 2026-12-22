"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";

export default function AccountProfilePage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwdMsg, setPwdMsg] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/account/profile")
      .then((r) => r.json())
      .then((d: { user?: { name: string; email: string; phone: string | null } }) => {
        if (d.user) {
          setName(d.user.name);
          setEmail(d.user.email);
          setPhone(d.user.phone ?? "");
        }
      });
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone }),
    });
    setMsg(res.ok ? "Profile updated." : "Could not save profile.");
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdMsg(null);
    const res = await authClient.changePassword({
      currentPassword,
      newPassword,
      revokeOtherSessions: false,
    });
    if (res.error) setPwdMsg(res.error.message ?? "Password change failed.");
    else {
      setPwdMsg("Password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-6 py-14">
      <Link href="/account" className="text-xs uppercase tracking-[0.12em] text-[#635a52] hover:text-[#161311]">
        ← Back to Account
      </Link>
      <h1 className="mt-4 font-serif text-4xl font-medium">Profile &amp; Security</h1>

      <form onSubmit={saveProfile} className="mt-8 space-y-4 border border-[#d6cec2] bg-white p-7">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6e542e]">Personal Details</h2>
        {msg && <p className="bg-[#e5ece7] px-3 py-2 text-xs text-[#2f5d46]">{msg}</p>}
        <div>
          <label className="text-xs font-medium">Full Name</label>
          <input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
        </div>
        <div>
          <label className="text-xs font-medium">Email (read-only)</label>
          <input disabled value={email} className="mt-1 w-full border border-[#d6cec2] bg-[#ede8df] px-3 py-2.5 text-sm text-[#635a52]" />
        </div>
        <div>
          <label className="text-xs font-medium">Phone</label>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
        </div>
        <button type="submit" className="bg-[#161311] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#f7f4ef] hover:bg-[#a83823]">
          Save Profile
        </button>
      </form>

      <form onSubmit={savePassword} className="mt-8 space-y-4 border border-[#d6cec2] bg-white p-7">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6e542e]">Change Password</h2>
        {pwdMsg && <p className="bg-[#ede8df] px-3 py-2 text-xs text-[#161311]">{pwdMsg}</p>}
        <div>
          <label className="text-xs font-medium">Current Password</label>
          <input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
        </div>
        <div>
          <label className="text-xs font-medium">New Password (min 8 chars)</label>
          <input type="password" minLength={8} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
        </div>
        <button type="submit" className="bg-[#a83823] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#f7f4ef] hover:bg-[#8c2d1b]">
          Update Password
        </button>
      </form>
    </div>
  );
}
