"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Department, Doctor } from "@/types";
import { formatINR } from "@/lib/utils";
import { Button } from "@/frontend/components/common/button";

export function DoctorsManager({
  doctors,
  departments,
}: {
  doctors: Doctor[];
  departments: Department[];
}) {
  const router = useRouter();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    full_name: "",
    designation: "Consultant",
    qualification: "",
    specialization: "",
    department_id: departments[0]?.id || "",
    experience_years: 8,
    registration_number: "KMC-000101",
    consultation_fee: 1200,
    availability_label: "Mon – Sat · 10:00 AM – 4:00 PM",
    biography: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function toggleActive(doc: Doctor) {
    await fetch(`/api/admin/doctors/${doc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_active: !doc.is_active }),
    });
    router.refresh();
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/admin/doctors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, languages: ["English", "Hindi"] }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to add doctor");
        return;
      }
      setShowAdd(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end">
        <Button onClick={() => setShowAdd((v) => !v)}>
          {showAdd ? "Close form" : "+ Add doctor"}
        </Button>
      </div>

      {showAdd && (
        <form onSubmit={handleAdd} className="bg-white border border-hairline rounded-[4px] p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input required placeholder="Full name (e.g. Dr. Aditi Rao)" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]" />
          <input required placeholder="Qualification (e.g. MBBS, MD)" value={form.qualification} onChange={(e) => setForm({ ...form, qualification: e.target.value })} className="h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]" />
          <input required placeholder="Specialization" value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} className="h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]" />
          <select value={form.department_id} onChange={(e) => setForm({ ...form, department_id: e.target.value })} className="h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]">
            {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <input type="number" min={0} placeholder="Experience years" value={form.experience_years} onChange={(e) => setForm({ ...form, experience_years: Number(e.target.value) })} className="h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]" />
          <input type="number" min={100} placeholder="Consultation fee (INR)" value={form.consultation_fee} onChange={(e) => setForm({ ...form, consultation_fee: Number(e.target.value) })} className="h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]" />
          <textarea required minLength={20} placeholder="Short professional biography (min 20 chars)" value={form.biography} onChange={(e) => setForm({ ...form, biography: e.target.value })} className="sm:col-span-2 p-3 border border-hairline-strong rounded-[4px] text-[14px]" rows={2} />
          {error && <p className="sm:col-span-2 text-[13px] text-[#9E2A2B]">{error}</p>}
          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" disabled={busy}>{busy ? "Saving..." : "Save doctor"}</Button>
          </div>
        </form>
      )}

      <div className="bg-white border border-hairline rounded-[4px] overflow-x-auto">
        <table className="w-full text-left text-[13.5px]">
          <thead className="bg-canvas border-b border-hairline text-[12px] uppercase tracking-[0.06em] text-ink-muted">
            <tr>
              <th className="py-3 px-4 font-medium">Doctor</th>
              <th className="py-3 px-4 font-medium">Department</th>
              <th className="py-3 px-4 font-medium">Experience</th>
              <th className="py-3 px-4 font-medium">Fee</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {doctors.map((d) => (
              <tr key={d.id}>
                <td className="py-3.5 px-4">
                  <p className="font-medium text-navy">{d.full_name}</p>
                  <p className="text-[12px] text-ink-muted">{d.qualification}</p>
                </td>
                <td className="py-3.5 px-4">{d.department_name}</td>
                <td className="py-3.5 px-4">{d.experience_years} yrs</td>
                <td className="py-3.5 px-4 tabular-nums">{formatINR(d.consultation_fee)}</td>
                <td className="py-3.5 px-4">
                  <span className={`text-[12px] font-medium ${d.is_active ? "text-[#1E5C42]" : "text-ink-muted"}`}>
                    {d.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="py-3.5 px-4 text-right">
                  <Button variant="secondary" size="sm" onClick={() => toggleActive(d)}>
                    {d.is_active ? "Deactivate" : "Activate"}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
