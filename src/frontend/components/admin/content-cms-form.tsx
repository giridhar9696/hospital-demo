"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import type { HospitalSettings } from "@/types";
import { Button } from "@/frontend/components/common/button";
import { BeamState } from "@/frontend/components/common/beam-state";

export function ContentCmsForm({ initial }: { initial: HospitalSettings }) {
  const router = useRouter();
  const [form, setForm] = useState({ ...initial });
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setSaved(false);
    setError("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save changes");
        return;
      }
      setSaved(true);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <BeamState active={busy} size="pulse-inner" colorVariant="ocean" strength={0.6} borderRadius={6} className="max-w-3xl">
    <form onSubmit={handleSave} aria-busy={busy} className="bg-white border border-hairline rounded-[6px] p-7 space-y-5">
      {saved && (
        <div className="bg-teal-tint/60 border border-teal/30 p-3 rounded-[4px] flex items-center gap-2 text-[14px] text-navy">
          <CheckCircle2 className="w-4 h-4 text-teal" />
          Website content saved. Refresh the public site to see updates live.
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-[12.5px] font-medium text-ink-muted mb-1">Hospital name</label>
          <input required value={form.hospital_name} onChange={(e) => setForm({ ...form, hospital_name: e.target.value })} className="w-full h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]" />
        </div>
        <div>
          <label className="block text-[12.5px] font-medium text-ink-muted mb-1">Tagline</label>
          <input required value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="w-full h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]" />
        </div>
      </div>
      <div>
        <label className="block text-[12.5px] font-medium text-ink-muted mb-1">Homepage hero headline</label>
        <input required value={form.hero_headline} onChange={(e) => setForm({ ...form, hero_headline: e.target.value })} className="w-full h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]" />
      </div>
      <div>
        <label className="block text-[12.5px] font-medium text-ink-muted mb-1">Homepage hero subheadline</label>
        <textarea rows={2} required value={form.hero_subheadline} onChange={(e) => setForm({ ...form, hero_subheadline: e.target.value })} className="w-full p-3 border border-hairline-strong rounded-[4px] text-[14px]" />
      </div>
      <div>
        <label className="block text-[12.5px] font-medium text-ink-muted mb-1">About Nivarana introduction</label>
        <textarea rows={3} required value={form.about_intro} onChange={(e) => setForm({ ...form, about_intro: e.target.value })} className="w-full p-3 border border-hairline-strong rounded-[4px] text-[14px]" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-[12.5px] font-medium text-ink-muted mb-1">Primary desk phone</label>
          <input required value={form.phone_primary} onChange={(e) => setForm({ ...form, phone_primary: e.target.value })} className="w-full h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]" />
        </div>
        <div>
          <label className="block text-[12.5px] font-medium text-ink-muted mb-1">24/7 Emergency phone</label>
          <input required value={form.phone_emergency} onChange={(e) => setForm({ ...form, phone_emergency: e.target.value })} className="w-full h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]" />
        </div>
        <div>
          <label className="block text-[12.5px] font-medium text-ink-muted mb-1">Address</label>
          <input required value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]" />
        </div>
        <div>
          <label className="block text-[12.5px] font-medium text-ink-muted mb-1">OPD hours</label>
          <input required value={form.opd_hours} onChange={(e) => setForm({ ...form, opd_hours: e.target.value })} className="w-full h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]" />
        </div>
      </div>
      {error && <p className="text-[13.5px] text-[#9E2A2B]">{error}</p>}
      <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Publish content updates"}</Button>
    </form>
    </BeamState>
  );
}
