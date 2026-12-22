"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, TestTube } from "lucide-react";

interface IntegrationRow {
  id: string;
  providerKey: string;
  environment: string;
  keyHints: Record<string, string>;
  connectionStatus: string;
  permissions: Array<{ name: string; status: string }>;
  lastTestedAt: string | null;
  lastError: string | null;
}

export default function AdminIntegrationsPage() {
  const [rows, setRows] = useState<IntegrationRow[]>([]);
  const [appKey, setAppKey] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/admin/integrations");
    if (res.ok) {
      const d = (await res.json()) as { integrations: IntegrationRow[] };
      setRows(d.integrations);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function saveAli(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const res = await fetch("/api/admin/integrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "save", providerKey: "aliexpress", environment: "SANDBOX", appKey, appSecret, accessToken }),
    });
    const d = (await res.json()) as { error?: string };
    if (res.ok) {
      setAppKey("");
      setAppSecret("");
      setAccessToken("");
      setMsg("Encrypted credentials stored server-side. Plaintext secrets are never returned after save.");
      await load();
    } else setMsg(d.error ?? "Save failed");
  }

  async function testConn(providerKey: string) {
    setMsg(null);
    const res = await fetch("/api/admin/integrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "test", providerKey }),
    });
    const d = (await res.json()) as { result?: { status: string; message: string } };
    if (d.result) setMsg(`[${providerKey.toUpperCase()} — ${d.result.status}] ${d.result.message}`);
    await load();
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Integration Settings</h1>
        <p className="text-xs text-[#635a52]">
          Credentials are encrypted at rest with AES-256-GCM and strictly masked after saving. AliExpress live API calls remain gated until Phase 7 verification.
        </p>
      </div>

      {msg && <div className="border border-[#161311] bg-[#ede8df] px-4 py-3 text-xs">{msg}</div>}

      <div className="grid gap-5 md:grid-cols-3">
        {rows.map((r) => (
          <div key={r.id} className="border border-[#d6cec2] bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-sm font-bold uppercase">{r.providerKey}</h2>
              <span className={`px-2 py-0.5 text-[10px] font-semibold ${r.connectionStatus === "CONNECTED" ? "bg-[#e5ece7] text-[#2f5d46]" : "bg-[#f5ebdc] text-[#7c4f0b]"}`}>
                {r.connectionStatus}
              </span>
            </div>
            <p className="text-[11px] text-[#635a52]">ENV: {r.environment}</p>
            <div className="space-y-1 font-mono text-[10px] text-[#3f3833]">
              <p>App Key: {r.keyHints.appKey || "Not saved"}</p>
              <p>App Secret: {r.keyHints.appSecret || "Not saved"}</p>
              <p>Token: {r.keyHints.accessToken || "Not saved"}</p>
            </div>
            {r.lastError && <p className="text-[10px] leading-snug text-[#7c4f0b]">{r.lastError}</p>}
            <button
              type="button"
              onClick={() => void testConn(r.providerKey)}
              className="inline-flex w-full items-center justify-center gap-1.5 border border-[#161311] py-2 text-[10px] font-semibold uppercase hover:bg-[#161311] hover:text-white"
            >
              <TestTube className="h-3.5 w-3.5" /> Test Connection
            </button>
            {r.providerKey === "aliexpress" && (
              <a
                href="/api/integrations/aliexpress/start"
                className="inline-flex w-full items-center justify-center bg-[#a83823] py-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-white hover:bg-[#8c2d1b]"
              >
                Authorize via AliExpress OAuth
              </a>
            )}
          </div>
        ))}
      </div>

      {/* AliExpress Open Platform Vault Form */}
      <form onSubmit={saveAli} className="space-y-4 border border-[#161311] bg-white p-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-[#a83823]" />
          <h2 className="text-xs font-semibold uppercase tracking-[0.14em]">
            Update AliExpress Open Platform Credentials (Server-Encrypted)
          </h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <input value={appKey} onChange={(e) => setAppKey(e.target.value)} placeholder="App Key (write-only)" className="border border-[#b5aa9a] px-3 py-2 font-mono text-xs" />
          <input type="password" value={appSecret} onChange={(e) => setAppSecret(e.target.value)} placeholder="App Secret (write-only)" className="border border-[#b5aa9a] px-3 py-2 font-mono text-xs" />
          <input type="password" value={accessToken} onChange={(e) => setAccessToken(e.target.value)} placeholder="OAuth Access Token (optional)" className="border border-[#b5aa9a] px-3 py-2 font-mono text-xs" />
        </div>
        <button type="submit" className="bg-[#161311] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white hover:bg-[#a83823]">
          Encrypt &amp; Save Credentials
        </button>
      </form>
    </div>
  );
}
