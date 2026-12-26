import { InkBrushHeading } from "@/frontend/components/common/ink-brush-heading";

export const metadata = { title: "Privacy Policy" };

export default function PrivacyPolicyPage() {
  return (
    <div className="bg-canvas min-h-screen py-16 md:py-24">
      <div className="nivara-container max-w-3xl bg-white border border-hairline rounded-[4px] p-8 md:p-14 space-y-6">
        <InkBrushHeading tone="dark" size="page">Privacy Policy</InkBrushHeading>
        <p className="text-[15px] text-ink leading-relaxed">
          This application is a portfolio demonstration for Nivarana Hospital. Do not submit real protected health information, government identifiers, or live payment card details.
        </p>
        <h2 className="font-display text-[20px] font-medium text-navy pt-2">Data Architecture (Production Target)</h2>
        <p className="text-[15px] text-ink leading-relaxed">
          When deployed with Supabase PostgreSQL and Row Level Security, patient profiles, appointments, medical reports, and payment records are strictly isolated per authenticated user. Medical report files reside in a private storage bucket accessible only through short-lived signed URLs.
        </p>
        <h2 className="font-display text-[20px] font-medium text-navy pt-2">Payment Security</h2>
        <p className="text-[15px] text-ink leading-relaxed">
          Online payments are designed to use Razorpay Checkout with server-side order creation, HMAC signature verification, and verified webhooks. Sensitive API keys never reach browser bundles.
        </p>
      </div>
    </div>
  );
}
