"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Camera, Globe, MapPin, ShieldCheck, Trash2 } from "lucide-react";
import { DISPLAY_CURRENCY_META } from "@tramea/shared";
import { authClient } from "@/lib/auth-client";
import { PasswordInput } from "@/components/password-input";
import { useCurrency } from "@/components/currency-provider";
import { Skeleton } from "@/components/skeleton";
import { NewsletterPreferenceCard } from "@/components/newsletter-preference-card";

interface AddressSummary {
  id: string;
  label: string;
  recipientName: string;
  line1: string;
  city: string;
  state: string;
  country: string;
  isDefaultShipping: boolean;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TM";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

function resizeImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read selected file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("File is not a valid image."));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Browser image processing unavailable."));
          return;
        }
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        const dx = (size - w) / 2;
        const dy = (size - h) / 2;
        ctx.drawImage(img, dx, dy, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function AccountProfilePage() {
  const { currency, setCurrency, currencies, rates, ratesLoaded, refreshing, rateInfo } = useCurrency();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [image, setImage] = useState<string>("");
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [memberSince, setMemberSince] = useState<string | null>(null);
  const [roles, setRoles] = useState<string[]>([]);
  const [defaultAddress, setDefaultAddress] = useState<AddressSummary | null>(null);
  const [addressCount, setAddressCount] = useState(0);

  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwdMsg, setPwdMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);

  useEffect(() => {
    void Promise.all([
      fetch("/api/account/profile").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/account/addresses").then((r) => (r.ok ? r.json() : null)),
    ]).then(([profData, addrData]) => {
      const p = profData as {
        user?: {
          name: string;
          email: string;
          phone: string | null;
          image: string | null;
          createdAt?: string;
        };
        roles?: string[];
      } | null;
      if (p?.user) {
        setName(p.user.name);
        setEmail(p.user.email);
        setPhone(p.user.phone ?? "");
        setImage(p.user.image ?? "");
        setImageUrlInput(
          p.user.image && /^https?:\/\//i.test(p.user.image) ? p.user.image : ""
        );
        if (p.user.createdAt) {
          setMemberSince(new Date(p.user.createdAt).toLocaleDateString());
        }
      }
      if (p?.roles) setRoles(p.roles);

      const a = addrData as { addresses?: AddressSummary[] } | null;
      const list = a?.addresses ?? [];
      setAddressCount(list.length);
      setDefaultAddress(list.find((x) => x.isDefaultShipping) ?? list[0] ?? null);
    }).finally(() => {
      setLoadingProfile(false);
    });
  }, []);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      setMsg({ kind: "err", text: "Please choose a JPG, PNG, or WebP image." });
      return;
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file);
      setImage(dataUrl);
      setImageUrlInput("");
      setMsg({ kind: "ok", text: "Photo ready — click Save Profile to apply." });
    } catch (err) {
      setMsg({ kind: "err", text: err instanceof Error ? err.message : "Could not process photo." });
    } finally {
      e.target.value = "";
    }
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setMsg(null);
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          image: image || "",
        }),
      });
      const data = (await res.json()) as { error?: string };
      setMsg(
        res.ok
          ? { kind: "ok", text: "Profile & photo saved." }
          : { kind: "err", text: data.error ?? "Could not save profile." }
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwdMsg(null);
    if (newPassword !== confirmPassword) {
      setPwdMsg({ kind: "err", text: "New passwords do not match." });
      return;
    }
    setSavingPwd(true);
    try {
      const res = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: false,
      });
      if (res.error) {
        setPwdMsg({ kind: "err", text: res.error.message ?? "Password change failed." });
      } else {
        setPwdMsg({ kind: "ok", text: "Password updated successfully." });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } finally {
      setSavingPwd(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-14 space-y-8">
      <div>
        <Link href="/account" className="text-xs uppercase tracking-[0.12em] text-[#635a52] hover:text-[#161311]">
          ← Back to Account Dashboard
        </Link>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-serif text-4xl font-medium">Profile &amp; Preferences</h1>
            <p className="mt-1 text-xs text-[#635a52]">
              Update your photo, personal details, currency, delivery addresses, and security settings.
            </p>
          </div>
          {memberSince && (
            <span className="border border-[#d6cec2] bg-[#ede8df] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.1em] text-[#635a52]">
              Member since {memberSince}
              {roles.length > 0 && !roles.every((r) => r === "CUSTOMER") ? ` · ${roles[0]}` : ""}
            </span>
          )}
        </div>
      </div>

      {/* Personal Details & Photo */}
      {loadingProfile ? (
        <div className="space-y-5 border border-[#e2dbd0] bg-white p-7" aria-label="Loading profile">
          <div className="flex items-center gap-4">
            <Skeleton className="h-20 w-20 shrink-0" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-8 w-32" />
              <Skeleton className="h-7 w-full max-w-sm" />
            </div>
          </div>
          <Skeleton className="h-10 w-full" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
      ) : (
      <form onSubmit={saveProfile} className="space-y-6 border border-[#d6cec2] bg-white p-7">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#6e542e]">
          Profile Photo &amp; Personal Details
        </h2>

        {msg && (
          <p
            className={`px-3.5 py-2.5 text-xs ${
              msg.kind === "ok" ? "bg-[#e5ece7] text-[#2f5d46]" : "bg-[#f3e3e4] text-[#8b1e24]"
            }`}
          >
            {msg.text}
          </p>
        )}

        <div className="flex flex-col gap-5 border-b border-[#ede8df] pb-6 sm:flex-row sm:items-center">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden border border-[#161311] bg-[#161311] text-lg font-semibold tracking-[0.12em] text-[#f7f4ef]">
            {image ? (
              <img
                src={image}
                alt={name || "Profile photo"}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <span>{getInitials(name)}</span>
            )}
          </div>
          <div className="flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handleFileSelect(e)}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 border border-[#161311] bg-white px-3.5 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] hover:bg-[#161311] hover:text-[#f7f4ef]"
              >
                <Camera className="h-3.5 w-3.5" /> Upload Photo
              </button>
              {image && (
                <button
                  type="button"
                  onClick={() => {
                    setImage("");
                    setImageUrlInput("");
                  }}
                  className="inline-flex items-center gap-1 border border-[#d6cec2] px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8b1e24] hover:border-[#8b1e24]"
                >
                  <Trash2 className="h-3 w-3" /> Remove
                </button>
              )}
            </div>
            <input
              type="url"
              value={imageUrlInput}
              onChange={(e) => {
                const v = e.target.value;
                setImageUrlInput(v);
                if (/^https?:\/\/.+/i.test(v.trim())) {
                  setImage(v.trim());
                }
              }}
              placeholder="Or paste an image URL (https://...)"
              className="w-full border border-[#d6cec2] px-3 py-1.5 text-xs focus:border-[#161311] focus:outline-none"
            />
            <p className="text-[10px] text-[#635a52]">
              Uploaded images are automatically resized to 256×256px square JPEG for fast loading.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="text-xs font-medium">Full Name</label>
            <input
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm focus:border-[#161311] focus:outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-medium">Email (read-only)</label>
            <input
              disabled
              value={email}
              className="mt-1 w-full border border-[#d6cec2] bg-[#ede8df] px-3 py-2.5 text-sm text-[#635a52]"
            />
          </div>
          <div>
            <label className="text-xs font-medium">Phone Number</label>
            <input
              autoComplete="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+234 800 000 0000"
              className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm focus:border-[#161311] focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={savingProfile}
          className="bg-[#161311] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#f7f4ef] hover:bg-[#a83823] disabled:opacity-60"
        >
          {savingProfile ? "Saving..." : "Save Profile"}
        </button>
      </form>
      )}

      {/* Currency & Saved Address Quick Controls */}
      <div className="grid gap-6 sm:grid-cols-2">
        <section className="space-y-3 border border-[#d6cec2] bg-white p-6">
          <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#6e542e]">
            <Globe className="h-3.5 w-3.5" /> Active Currency
          </h2>
          <p className="text-xs text-[#635a52]">
            Changes every price across the store immediately.
          </p>
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value as typeof currency)}
            className="w-full border border-[#b5aa9a] bg-[#fbf9f6] px-3 py-2.5 font-mono text-xs font-medium"
          >
            {currencies.map((code) => (
              <option key={code} value={code}>
                {code} ({DISPLAY_CURRENCY_META[code].symbol.trim()}) —{" "}
                {DISPLAY_CURRENCY_META[code].label}
              </option>
            ))}
          </select>
          {!ratesLoaded || !rates || refreshing ? (
            <Skeleton className="h-3 w-36" />
          ) : (
            <p className="text-[11px] font-light tabular-nums text-[#635a52]">
              $1 = {rates[currency]} {currency} ({rateInfo.isLive ? "Live FX" : "Reference"})
            </p>
          )}
        </section>

        <section className="flex flex-col justify-between space-y-3 border border-[#d6cec2] bg-white p-6">
          <div>
            <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#6e542e]">
              <MapPin className="h-3.5 w-3.5" /> Delivery Addresses ({addressCount})
            </h2>
            {defaultAddress ? (
              <div className="mt-2.5 text-xs text-[#3f3833]">
                <p className="font-semibold text-[#161311]">
                  {defaultAddress.label} · {defaultAddress.recipientName}
                </p>
                <p>{defaultAddress.line1}</p>
                <p className="text-[#635a52]">
                  {defaultAddress.city}, {defaultAddress.state}, {defaultAddress.country}
                </p>
              </div>
            ) : (
              <p className="mt-2.5 text-xs text-[#635a52]">
                No saved delivery address yet. Add one for faster checkout.
              </p>
            )}
          </div>
          <Link
            href="/account/addresses"
            className="inline-block w-fit border border-[#161311] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] hover:bg-[#161311] hover:text-[#f7f4ef]"
          >
            Manage Addresses
          </Link>
        </section>
      </div>

      <NewsletterPreferenceCard />

      {/* Password & Security */}
      <form onSubmit={savePassword} className="space-y-4 border border-[#d6cec2] bg-white p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#6e542e]">
            <ShieldCheck className="h-3.5 w-3.5" /> Change Password
          </h2>
          <Link href="/forgot-password" className="text-[11px] font-medium text-[#a83823] hover:underline">
            Forgot current password?
          </Link>
        </div>
        {pwdMsg && (
          <p
            className={`px-3.5 py-2.5 text-xs ${
              pwdMsg.kind === "ok" ? "bg-[#e5ece7] text-[#2f5d46]" : "bg-[#f3e3e4] text-[#8b1e24]"
            }`}
          >
            {pwdMsg.text}
          </p>
        )}
        <div>
          <label className="text-xs font-medium">Current Password</label>
          <PasswordInput
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-medium">New Password (min 8 chars)</label>
            <PasswordInput
              minLength={8}
              required
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs font-medium">Confirm New Password</label>
            <PasswordInput
              minLength={8}
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={savingPwd}
          className="bg-[#a83823] px-6 py-3 text-xs font-semibold uppercase tracking-[0.14em] text-[#f7f4ef] hover:bg-[#8c2d1b] disabled:opacity-60"
        >
          {savingPwd ? "Updating..." : "Update Password"}
        </button>
      </form>
    </div>
  );
}
