import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getSessionUser, isAdminRole } from "@/backend/auth/session";
import { getStore } from "@/backend/data/store";
import { formatDate } from "@/lib/utils";
import { NivaraLogo } from "@/frontend/components/common/nivara-logo";
import { PrintButton } from "@/frontend/components/common/print-button";

export default async function PatientReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getSessionUser();
  const rep = (await getStore()).medical_reports.find((r) => r.id === id);
  if (!rep) notFound();
  if (!isAdminRole(user?.role) && rep.patient_id !== user?.patient_id) notFound();

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between gap-4 no-print">
        <Link href="/patient/reports" className="inline-flex items-center gap-1.5 text-[13.5px] text-ink-muted hover:text-navy">
          <ArrowLeft className="w-4 h-4" /> Back to reports
        </Link>
        <PrintButton />
      </div>

      <article className="bg-white border border-hairline rounded-[4px] p-8 md:p-12 space-y-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-6">
          <NivaraLogo tone="dark" />
          <div className="text-right text-[13px] text-ink-muted">
            <p className="font-medium text-navy">{rep.report_code}</p>
            <p>Issued {formatDate(rep.report_date)}</p>
            {rep.is_demo_sample && (
              <p className="text-[11.5px] uppercase tracking-[0.08em] text-teal mt-1">Sample Clinical Report</p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[14px]">
          <div><p className="text-ink-muted text-[12px]">Patient</p><p className="font-medium text-navy">{rep.patient_name}</p></div>
          <div><p className="text-ink-muted text-[12px]">Ordering Physician</p><p className="font-medium text-navy">{rep.doctor_name}</p></div>
          <div><p className="text-ink-muted text-[12px]">Investigation</p><p className="font-medium text-navy">{rep.title}</p></div>
          <div><p className="text-ink-muted text-[12px]">Category</p><p className="font-medium text-navy">{rep.category}</p></div>
        </div>

        <div className="border border-hairline rounded-[4px] overflow-hidden">
          <table className="w-full text-left text-[14px]">
            <thead className="bg-canvas border-b border-hairline text-[12px] uppercase tracking-[0.06em] text-ink-muted">
              <tr>
                <th className="py-3 px-4 font-medium">Parameter</th>
                <th className="py-3 px-4 font-medium">Result</th>
                <th className="py-3 px-4 font-medium">Unit</th>
                <th className="py-3 px-4 font-medium">Reference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {rep.findings.map((f) => (
                <tr key={f.parameter}>
                  <td className="py-3.5 px-4 font-medium text-ink-strong">{f.parameter}</td>
                  <td className={`py-3.5 px-4 font-medium tabular-nums ${f.flag === "high" ? "text-[#9E2A2B]" : "text-navy"}`}>
                    {f.result} {f.flag === "high" ? "↑" : ""}
                  </td>
                  <td className="py-3.5 px-4 text-ink-muted">{f.unit}</td>
                  <td className="py-3.5 px-4 text-ink-muted">{f.reference}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div>
          <h2 className="text-[12.5px] font-medium uppercase tracking-[0.1em] text-ink-muted mb-2">Clinical impression</h2>
          <p className="text-[14.5px] text-ink leading-relaxed">{rep.summary}</p>
        </div>

        <p className="pt-6 border-t border-hairline text-[12px] text-ink-muted">
          Synthetic sample document generated solely for portfolio demonstration. Do not use for medical decisions.
        </p>
      </article>
    </div>
  );
}
