"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import type { Patient } from "@/types";
import { Button } from "@/frontend/components/common/button";
import { BeamState } from "@/frontend/components/common/beam-state";

export function ProfileForm({ patient }: { patient: Patient }) {
  const router = useRouter();
  const [form, setForm] = useState({
    full_name: patient.full_name,
    phone: patient.phone,
    date_of_birth: patient.date_of_birth || "",
    gender: patient.gender,
    blood_group: patient.blood_group || "",
    address: patient.address || "",
    emergency_contact_name: patient.emergency_contact_name || "",
    emergency_contact_phone: patient.emergency_contact_phone || "",
  });
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setSaved(false);
    setError("");
    try {
      const res = await fetch("/api/patient/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not update profile");
        return;
      }
      setSaved(true);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <BeamState active={busy} size="pulse-inner" colorVariant="ocean" strength={0.6} borderRadius={6} className="max-w-2xl">
    <form onSubmit={handleSave} aria-busy={busy} className="bg-white border border-hairline rounded-[6px] p-7 space-y-5">
      {saved && (
        <div className="bg-teal-tint/60 border border-teal/30 p-3 rounded-[4px] flex items-center gap-2 text-[14px] text-navy">
          <CheckCircle2 className="w-4 h-4 text-teal" /> Profile updated.
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-[13px] font-medium text-ink-strong mb-1">Full name</label>
          <input type="text" required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]" />
        </div>
        <div>
          <label className="block text-[13px] font-medium text-ink-strong mb-1">Phone</label>
          <input type="tel" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]" />
        </div>
        <div>
          <label className="block text-[13px] font-medium text-ink-strong mb-1">Date of birth</label>
          <input type="date" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]" />
        </div>
        <div>
          <label className="block text-[13px] font-medium text-ink-strong mb-1">Gender</label>
          <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value as Patient["gender"] })} className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]">
            <option>Female</option>
            <option>Male</option>
            <option>Other</option>
            <option>Prefer not to say</option>
          </select>
        </div>
        <div>
          <label className="block text-[13px] font-medium text-ink-strong mb-1">Blood group</label>
          <input type="text" value={form.blood_group} onChange={(e) => setForm({ ...form, blood_group: e.target.value })} className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]" />
        </div>
        <div>
          <label className="block text-[13px] font-medium text-ink-strong mb-1">Emergency contact name</label>
          <input type="text" value={form.emergency_contact_name} onChange={(e) => setForm({ ...form, emergency_contact_name: e.target.value })} className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]" />
        </div>
        <div>
          <label className="block text-[13px] font-medium text-ink-strong mb-1">Emergency contact phone</label>
          <input type="tel" value={form.emergency_contact_phone} onChange={(e) => setForm({ ...form, emergency_contact_phone: e.target.value })} className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]" />
        </div>
      </div>
      <div>
        <label className="block text-[13px] font-medium text-ink-strong mb-1">Address</label>
        <textarea rows={2} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full p-3 border border-hairline-strong rounded-[4px] text-[14.5px]" />
      </div>
      {error && <p className="text-[13.5px] text-[#9E2A2B]">{error}</p>}
      <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Save changes"}</Button>
    </form>
    </BeamState>
  );
}
