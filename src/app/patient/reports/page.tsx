import Link from "next/link";
import { ArrowRight, FileText } from "lucide-react";
import { getSessionUser } from "@/backend/auth/session";
import { getStore } from "@/backend/data/store";
import { formatDate } from "@/lib/utils";

export default async function PatientReportsPage() {
  const user = await getSessionUser();
  const reports = getStore().medical_reports.filter((r) => r.patient_id === user?.patient_id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-light text-navy">Medical Reports</h1>
        <p className="text-[14.5px] text-ink-muted">
          Only records assigned to your account are displayed. Sample reports below are illustrative entries.
        </p>
      </div>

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
                Open & print <ArrowRight className="w-3.5 h-3.5" />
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
