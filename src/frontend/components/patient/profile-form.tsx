"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Pencil, X } from "lucide-react";
import type { Patient } from "@/types";
import { Button } from "@/frontend/components/common/button";
import { BeamState } from "@/frontend/components/common/beam-state";
import { formatDate } from "@/lib/utils";

export function ProfileForm({ patient }: { patient: Patient }) {
  const router = useRouter();
  const [isEditing, setIsEditing] = useState(false);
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

  function handleCancel() {
    setForm({
      full_name: patient.full_name,
      phone: patient.phone,
      date_of_birth: patient.date_of_birth || "",
      gender: patient.gender,
      blood_group: patient.blood_group || "",
      address: patient.address || "",
      emergency_contact_name: patient.emergency_contact_name || "",
      emergency_contact_phone: patient.emergency_contact_phone || "",
    });
    setError("");
    setIsEditing(false);
  }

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
      setIsEditing(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!isEditing) {
    const details = [
      { label: "Full name", value: form.full_name || "Not provided" },
      { label: "Phone", value: form.phone || "Not provided" },
      {
        label: "Date of birth",
        value: form.date_of_birth ? formatDate(form.date_of_birth) : "Not provided",
      },
      { label: "Gender", value: form.gender || "Not provided" },
      { label: "Blood group", value: form.blood_group || "Not provided" },
      {
        label: "Emergency contact name",
        value: form.emergency_contact_name || "Not provided",
      },
      {
        label: "Emergency contact phone",
        value: form.emergency_contact_phone || "Not provided",
      },
      { label: "Address", value: form.address || "Not provided", full: true },
    ];

    return (
      <div className="max-w-2xl bg-white border border-hairline rounded-[6px] p-7 space-y-6">
        {saved && (
          <div className="bg-teal-tint/60 border border-teal/30 p-3 rounded-[4px] flex items-center gap-2 text-[14px] text-navy">
            <CheckCircle2 className="w-4 h-4 text-teal" /> Profile updated.
          </div>
        )}

        <div className="flex items-center justify-between gap-4 border-b border-hairline pb-4">
          <div>
            <h2 className="font-display text-[18px] font-medium text-navy">
              Personal &amp; Emergency Details
            </h2>
            <p className="text-[13px] text-ink-muted">
              Review your registered contact and medical profile information.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setSaved(false);
              setIsEditing(true);
            }}
          >
            <Pencil className="w-3.5 h-3.5" />
            Edit details
          </Button>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5">
          {details.map((item) => (
            <div
              key={item.label}
              className={item.full ? "sm:col-span-2 pt-2 border-t border-hairline/70" : ""}
            >
              <dt className="text-[12px] font-medium uppercase tracking-[0.06em] text-ink-muted mb-1">
                {item.label}
              </dt>
              <dd className="text-[15px] font-medium text-ink-strong">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    );
  }

  return (
    <BeamState
      active={busy}
      size="pulse-inner"
      colorVariant="ocean"
      strength={0.6}
      borderRadius={6}
      className="max-w-2xl"
    >
      <form
        onSubmit={handleSave}
        aria-busy={busy}
        className="bg-white border border-hairline rounded-[6px] p-7 space-y-5"
      >
        <div className="flex items-center justify-between gap-4 border-b border-hairline pb-4">
          <h2 className="font-display text-[18px] font-medium text-navy">
            Edit Profile Details
          </h2>
          <Button type="button" variant="ghost" size="sm" onClick={handleCancel}>
            <X className="w-4 h-4" />
            Cancel
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[13px] font-medium text-ink-strong mb-1">Full name</label>
            <input
              type="text"
              required
              value={form.full_name}
              onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-ink-strong mb-1">Phone</label>
            <input
              type="tel"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-ink-strong mb-1">Date of birth</label>
            <input
              type="date"
              value={form.date_of_birth}
              onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
              className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-ink-strong mb-1">Gender</label>
            <select
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value as Patient["gender"] })}
              className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
            >
              <option>Female</option>
              <option>Male</option>
              <option>Other</option>
              <option>Prefer not to say</option>
            </select>
          </div>
          <div>
            <label className="block text-[13px] font-medium text-ink-strong mb-1">Blood group</label>
            <input
              type="text"
              value={form.blood_group}
              onChange={(e) => setForm({ ...form, blood_group: e.target.value })}
              className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-ink-strong mb-1">Emergency contact name</label>
            <input
              type="text"
              value={form.emergency_contact_name}
              onChange={(e) => setForm({ ...form, emergency_contact_name: e.target.value })}
              className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-medium text-ink-strong mb-1">Emergency contact phone</label>
            <input
              type="tel"
              value={form.emergency_contact_phone}
              onChange={(e) => setForm({ ...form, emergency_contact_phone: e.target.value })}
              className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
            />
          </div>
        </div>
        <div>
          <label className="block text-[13px] font-medium text-ink-strong mb-1">Address</label>
          <textarea
            rows={2}
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full p-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
          />
        </div>
        {error && <p className="text-[13.5px] text-[#9E2A2B]">{error}</p>}
        <div className="flex items-center gap-3">
          <Button type="submit" disabled={busy}>
            {busy ? "Saving..." : "Save changes"}
          </Button>
          <Button type="button" variant="secondary" disabled={busy} onClick={handleCancel}>
            Cancel
          </Button>
        </div>
      </form>
    </BeamState>
  );
}
