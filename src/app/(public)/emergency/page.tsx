import Link from "next/link";
import { PhoneCall, Ambulance, ShieldAlert, ArrowRight } from "lucide-react";
import { getSettings } from "@/backend/data/store";
import { buttonVariants } from "@/frontend/components/common/button";
import { InkBrushHeading } from "@/frontend/components/common/ink-brush-heading";

export const metadata = { title: "Emergency Information" };

export default async function EmergencyPage() {
  const settings = await getSettings();
  return (
    <div className="bg-canvas min-h-screen">
      <section className="bg-navy text-white py-16 md:py-24">
        <div className="nivara-container max-w-4xl">
          <div className="inline-flex items-center gap-2 text-gold text-[13px] font-medium uppercase tracking-[0.12em] mb-4">
            <ShieldAlert className="w-4 h-4" />
            <span>24/7 Emergency & Trauma Care</span>
          </div>
          <InkBrushHeading tone="light" size="hero" className="mb-6">
            Immediate stabilization without waiting queues.
          </InkBrushHeading>
          <p className="text-[17px] text-white/80 leading-relaxed max-w-2xl mb-8">
            Our ground-floor Emergency Medicine wing operates continuously with direct ambulance canopy access, resuscitation bays, and on-call cardiology, neurology, and trauma specialists.
          </p>
          <div className="flex flex-col sm:flex-row gap-4">
            <a
              href={`tel:${settings.phone_emergency.replace(/\s+/g, "")}`}
              className={buttonVariants({ variant: "inverse", size: "lg" })}
            >
              <PhoneCall className="w-4 h-4" />
              Call {settings.phone_emergency}
            </a>
            <Link href="/contact" className={buttonVariants({ variant: "inverseOutline", size: "lg" })}>
              Directions to North Gate
            </Link>
          </div>
        </div>
      </section>

      <section className="py-16 md:py-24">
        <div className="nivara-container grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="bg-white border border-hairline rounded-[4px] p-8">
            <Ambulance className="w-6 h-6 text-teal mb-4" />
            <h2 className="font-display text-[20px] font-medium text-navy mb-2">Ambulance arrival</h2>
            <p className="text-[14.5px] text-ink leading-relaxed">
              Enter via the North Gate ramp off {settings.address}. Security and triage nurses clear immediate stretcher access to our acute bays.
            </p>
          </div>
          <div className="bg-white border border-hairline rounded-[4px] p-8">
            <PhoneCall className="w-6 h-6 text-teal mb-4" />
            <h2 className="font-display text-[20px] font-medium text-navy mb-2">When to seek urgent care</h2>
            <p className="text-[14.5px] text-ink leading-relaxed">
              Chest discomfort, sudden weakness or slurred speech, severe breathlessness, major trauma, uncontrolled bleeding, or acute high fever in infants.
            </p>
          </div>
          <div className="bg-white border border-hairline rounded-[4px] p-8">
            <ShieldAlert className="w-6 h-6 text-teal mb-4" />
            <h2 className="font-display text-[20px] font-medium text-navy mb-2">Emergency helpline</h2>
            <p className="text-[14.5px] text-ink leading-relaxed">
              For any acute life-threatening medical emergency across India, dial <strong>108</strong> or <strong>112</strong> immediately.
            </p>
          </div>
        </div>

        <div className="nivara-container mt-12">
          <Link href="/book-appointment" className="link-underline text-[15px] font-medium text-navy">
            For non-urgent visits, book an outpatient slot <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
