"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { MedicalReport, Patient, ReportCategory } from "@/types";
import { formatDate } from "@/lib/utils";
import { Button } from "@/frontend/components/common/button";

const CATEGORIES: ReportCategory[] = [
  "Blood Test",
  "X-ray",
  "MRI",
  "CT Scan",
  "Ultrasound",
  "General Diagnostic Report",
];

export function ReportsManager({
  reports,
  patients,
}: {
  reports: MedicalReport[];
  patients: Patient[];
}) {
  const router = useRouter();
  const [patientId, setPatientId] = useState(patients[0]?.id || "");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ReportCategory>("Blood Test");
  const [summary, setSummary] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patient_id: patientId, title, category, summary }),
      });
      if (res.ok) {
        setTitle("");
        setSummary("");
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={handleUpload} className="bg-white border border-hairline rounded-[4px] p-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
        <div className="md:col-span-3">
          <label className="block text-[12px] text-ink-muted mb-1">Assign to patient</label>
          <select value={patientId} onChange={(e) => setPatientId(e.target.value)} className="w-full h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]">
            {patients.map((p) => <option key={p.id} value={p.id}>{p.full_name} ({p.patient_code})</option>)}
          </select>
        </div>
        <div className="md:col-span-4">
          <label className="block text-[12px] text-ink-muted mb-1">Report title</label>
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Vitamin D3 Panel" className="w-full h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]" />
        </div>
        <div className="md:col-span-3">
          <label className="block text-[12px] text-ink-muted mb-1">Category</label>
          <select value={category} onChange={(e) => setCategory(e.target.value as ReportCategory)} className="w-full h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]">
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="md:col-span-2">
          <Button type="submit" disabled={busy} className="w-full h-10">Assign</Button>
        </div>
        <div className="md:col-span-12">
          <input value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Clinical summary impression (optional)" className="w-full h-10 px-3 border border-hairline-strong rounded-[4px] text-[14px]" />
        </div>
      </form>

      <div className="bg-white border border-hairline rounded-[4px] overflow-x-auto">
        <table className="w-full text-left text-[13.5px]">
          <thead className="bg-canvas border-b border-hairline text-[12px] uppercase tracking-[0.06em] text-ink-muted">
            <tr>
              <th className="py-3 px-4 font-medium">Code</th>
              <th className="py-3 px-4 font-medium">Report Title</th>
              <th className="py-3 px-4 font-medium">Patient</th>
              <th className="py-3 px-4 font-medium">Category</th>
              <th className="py-3 px-4 font-medium">Issued</th>
              <th className="py-3 px-4 font-medium text-right">Preview</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {reports.map((r) => (
              <tr key={r.id}>
                <td className="py-3.5 px-4 font-medium text-navy">{r.report_code}</td>
                <td className="py-3.5 px-4">{r.title}</td>
                <td className="py-3.5 px-4">{r.patient_name}</td>
                <td className="py-3.5 px-4 text-ink-muted">{r.category}</td>
                <td className="py-3.5 px-4 text-ink-muted">{formatDate(r.report_date)}</td>
                <td className="py-3.5 px-4 text-right">
                  <Link href={`/patient/reports/${r.id}`} className="text-teal font-medium hover:underline">
                    Open
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
