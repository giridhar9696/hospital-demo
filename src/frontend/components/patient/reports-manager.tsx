"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, FileText, Plus, X } from "lucide-react";
import type { MedicalReport, ReportCategory } from "@/types";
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

export function PatientReportsManager({ initialReports }: { initialReports: MedicalReport[] }) {
  const router = useRouter();
  const [reports, setReports] = useState<MedicalReport[]>(initialReports);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    title: "",
    category: "Blood Test" as ReportCategory,
    doctor_name: "",
    report_date: new Date().toISOString().slice(0, 10),
    summary: "",
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/patient/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not add medical report.");
        return;
      }
      if (data.report) {
        setReports((prev) => [data.report, ...prev]);
      }
      setForm({
        title: "",
        category: "Blood Test",
        doctor_name: "",
        report_date: new Date().toISOString().slice(0, 10),
        summary: "",
      });
      setShowForm(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[28px] font-light text-navy">Medical Reports</h1>
          <p className="text-[14.5px] text-ink-muted">
            Only records assigned to your account are displayed. Sample reports below are illustrative entries.
          </p>
        </div>
        <Button
          type="button"
          variant={showForm ? "secondary" : "primary"}
          size="md"
          onClick={() => {
            setError("");
            setShowForm((v) => !v);
          }}
        >
          {showForm ? (
            <>
              <X className="w-4 h-4" /> Close form
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" /> Add medical report
            </>
          )}
        </Button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          aria-busy={busy}
          className="bg-white border border-hairline rounded-[6px] p-6 md:p-7 space-y-4 max-w-2xl"
        >
          <h2 className="font-display text-[19px] font-medium text-navy">
            Add New Medical Report
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[13px] font-medium text-ink-strong mb-1">
                Report title
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Complete Blood Count (CBC)"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-ink-strong mb-1">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as ReportCategory })}
                className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-ink-strong mb-1">
                Doctor / Lab name
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Dr. Ananya Rao"
                value={form.doctor_name}
                onChange={(e) => setForm({ ...form, doctor_name: e.target.value })}
                className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-ink-strong mb-1">
                Report date
              </label>
              <input
                type="date"
                required
                value={form.report_date}
                onChange={(e) => setForm({ ...form, report_date: e.target.value })}
                className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
              />
            </div>
          </div>
          <div>
            <label className="block text-[13px] font-medium text-ink-strong mb-1">
              Summary / Clinical notes
            </label>
            <textarea
              rows={3}
              required
              placeholder="Enter key findings, measurements, or physician remarks..."
              value={form.summary}
              onChange={(e) => setForm({ ...form, summary: e.target.value })}
              className="w-full p-3 border border-hairline-strong rounded-[4px] text-[14.5px]"
            />
          </div>
          {error && <p className="text-[13.5px] text-[#9E2A2B]">{error}</p>}
          <div className="flex items-center gap-3">
            <Button type="submit" disabled={busy}>
              {busy ? "Saving report..." : "Save medical report"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => setShowForm(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {reports.map((rep) => (
          <Link
            key={rep.id}
            href={`/patient/reports/${rep.id}`}
            className="bg-white border border-hairline rounded-[4px] p-6 hover:border-navy/40 transition-colors flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between text-[12px] text-ink-muted mb-3">
                <span className="font-medium text-teal uppercase tracking-[0.08em]">{rep.category}</span>
                <span>{rep.report_code}</span>
              </div>
              <h2 className="font-display text-[19px] font-medium text-navy mb-1 flex items-center gap-2">
                <FileText className="w-4 h-4 text-teal shrink-0" />
                {rep.title}
              </h2>
              <p className="text-[13.5px] text-ink-muted mb-4">
                {rep.doctor_name} · {formatDate(rep.report_date)}
              </p>
              <p className="text-[14px] text-ink line-clamp-2">{rep.summary}</p>
            </div>
            <div className="mt-5 pt-4 border-t border-hairline flex items-center justify-between text-[13px]">
              <span className="text-ink-muted">{rep.is_demo_sample ? "Illustrative sample" : "Verified"}</span>
              <span className="font-medium text-navy inline-flex items-center gap-1">
                Open &amp; print <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </Link>
        ))}
        {reports.length === 0 && (
          <p className="text-[14.5px] text-ink-muted">No diagnostic reports have been assigned to your account yet.</p>
        )}
      </div>
    </div>
  );
}
