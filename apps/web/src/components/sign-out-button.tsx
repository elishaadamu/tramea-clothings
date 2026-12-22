"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export function SignOutButton() {
  const router = useRouter();
  async function handleSignOut() {
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }
  return (
    <button
      type="button"
      onClick={() => void handleSignOut()}
      className="inline-flex items-center gap-1.5 border border-[#b5aa9a] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#161311] hover:border-[#8b1e24] hover:text-[#8b1e24]"
    >
      <LogOut className="h-3.5 w-3.5" /> Sign Out
    </button>
  );
}
