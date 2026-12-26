import { InkBrushHeading } from "@/frontend/components/common/ink-brush-heading";

export const metadata = { title: "Terms & Conditions" };

export default function TermsPage() {
  return (
    <div className="bg-canvas min-h-screen py-16 md:py-24">
      <div className="nivara-container max-w-3xl bg-white border border-hairline rounded-[4px] p-8 md:p-14 space-y-6">
        <InkBrushHeading tone="dark" size="page">Terms & Conditions</InkBrushHeading>
        <p className="text-[15px] text-ink leading-relaxed">
          Nivarana Hospital website content, doctor profiles, health packages, diagnostic reports, and testimonials displayed in this version are fictional illustrative data prepared for demonstration purposes.
        </p>
        <h2 className="font-display text-[20px] font-medium text-navy pt-2">Appointments & Cancellation</h2>
        <p className="text-[15px] text-ink leading-relaxed">
          Outpatient appointment slots may be cancelled prior to the scheduled consultation through the Patient Portal. Cancelled slots are automatically released so other patients can reserve them.
        </p>
        <h2 className="font-display text-[20px] font-medium text-navy pt-2">Clinical Disclaimer</h2>
        <p className="text-[15px] text-ink leading-relaxed">
          Information published here does not constitute medical advice. Prior to any live hospital launch, clinical packages, terms, and applicable Indian healthcare data protection compliance must be formally reviewed.
        </p>
      </div>
    </div>
  );
}
