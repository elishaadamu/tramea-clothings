"use client";

import React, { useState } from "react";
import { Mail, MapPin, Clock } from "lucide-react";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<{ kind: "idle" | "busy" | "ok" | "err"; text?: string }>({ kind: "idle" });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus({ kind: "busy" });
    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, subject, message }),
    });
    const data = (await res.json()) as { message?: string; error?: string };
    if (res.ok) {
      setStatus({ kind: "ok", text: data.message ?? "Message received." });
      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
    } else {
      setStatus({ kind: "err", text: data.error ?? "Failed to send message." });
    }
  }

  return (
    <div className="mx-auto max-w-[1100px] px-6 py-16 lg:px-10">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#a83823]">Client Concierge</p>
      <h1 className="mt-2 font-serif text-4xl font-medium sm:text-5xl">Contact Us</h1>
      <div className="mt-10 grid gap-12 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-5">
          <p className="text-sm leading-relaxed text-[#3f3833]">
            Our concierge assists with sizing guidance, virgin hair length recommendations, order tracking, and exchange requests.
          </p>
          <div className="space-y-4 border-t border-[#d6cec2] pt-6 text-sm">
            <p className="flex items-center gap-3"><Mail className="h-4 w-4 shrink-0 text-[#a83823]" /> <a href="mailto:shop.trameaclothings@gmail.com" className="underline underline-offset-2 hover:text-[#a83823]">shop.trameaclothings@gmail.com</a></p>
            <p className="flex items-center gap-3"><Clock className="h-4 w-4 text-[#8e6e3f]" /> Mon – Sat, 09:00 – 19:00 WAT / GMT</p>
            <p className="flex items-start gap-3"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#8e6e3f]" /> <span>8, New Layout, Bassa, Plateau State, Nigeria · International Dispatch<br /><span className="text-xs text-[#635a52]">TRAMEA CLOTHINGS BUSINESSES · CAC BN 10096488</span></span></p>
          </div>
        </div>
        <form onSubmit={onSubmit} className="space-y-4 border border-[#d6cec2] bg-white p-8 lg:col-span-7">
          {status.kind === "ok" && <div className="bg-[#efeae1] px-4 py-3 text-xs text-[#2b241d]">{status.text}</div>}
          {status.kind === "err" && <div className="bg-[#f3e3e4] px-4 py-3 text-xs text-[#8b1e24]">{status.text}</div>}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium">Name *</label>
              <input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium">Email *</label>
              <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium">Subject *</label>
            <input required value={subject} onChange={(e) => setSubject(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
          </div>
          <div>
            <label className="text-xs font-medium">Message *</label>
            <textarea required rows={5} value={message} onChange={(e) => setMessage(e.target.value)} className="mt-1 w-full border border-[#b5aa9a] px-3 py-2.5 text-sm" />
          </div>
          <button
            type="submit"
            disabled={status.kind === "busy"}
            className="bg-[#161311] px-8 py-3.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#f7f4ef] hover:bg-[#a83823]"
          >
            {status.kind === "busy" ? "Sending..." : "Send Message"}
          </button>
        </form>
      </div>
    </div>
  );
}
