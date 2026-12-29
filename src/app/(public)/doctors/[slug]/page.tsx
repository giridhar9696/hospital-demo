import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Calendar, Globe2, ShieldCheck } from "lucide-react";
import { getAvailableSlots, getDoctorBySlug } from "@/backend/data/store";
import { formatINR, formatTime12h, getTodayISO } from "@/lib/utils";
import { buttonVariants } from "@/frontend/components/common/button";
import { InkBrushHeading } from "@/frontend/components/common/ink-brush-heading";

export default async function DoctorDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const doc = await getDoctorBySlug(slug);
  if (!doc) notFound();

  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (tomorrow.getDay() === 0) tomorrow.setDate(tomorrow.getDate() + 1);
  const dateStr = tomorrow.toISOString().slice(0, 10) || getTodayISO();
  const sampleSlots = (await getAvailableSlots(doc.id, dateStr)).filter((s) => s.available).slice(0, 6);

  return (
    <div className="bg-canvas min-h-screen py-12 md:py-20">
      <div className="nivara-container">
        <Link href="/doctors" className="inline-flex items-center gap-1.5 text-[13.5px] text-ink-muted hover:text-navy mb-8">
          <ArrowLeft className="w-4 h-4" /> Back to doctors
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          <div className="lg:col-span-4">
            <div className="relative aspect-[3/4] rounded-[4px] overflow-hidden bg-[#EDF1F3] border border-hairline">
              <Image src={doc.image_url} alt={doc.full_name} fill priority className="object-cover object-top" />
            </div>
          </div>

          <div className="lg:col-span-8 space-y-8">
            <div className="border-b border-hairline pb-8">
              <p className="text-[13px] font-medium uppercase tracking-[0.1em] text-teal mb-2">
                {doc.department_name}
              </p>
              <InkBrushHeading tone="dark" size="page" className="mb-2">
                {doc.full_name}
              </InkBrushHeading>
              <p className="text-[17px] text-ink-strong font-medium mb-1">{doc.designation}</p>
              <p className="text-[15px] text-ink-muted">{doc.qualification}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pb-8 border-b border-hairline">
              <div>
                <p className="text-[12px] uppercase tracking-[0.08em] text-ink-muted mb-1">Experience</p>
                <p className="font-display text-[22px] font-medium text-navy">{doc.experience_years} years</p>
              </div>
              <div>
                <p className="text-[12px] uppercase tracking-[0.08em] text-ink-muted mb-1">Consultation fee</p>
                <p className="font-display text-[22px] font-medium text-navy tabular-nums">{formatINR(doc.consultation_fee)}</p>
              </div>
              <div>
                <p className="text-[12px] uppercase tracking-[0.08em] text-ink-muted mb-1">Availability</p>
                <p className="text-[14.5px] font-medium text-ink-strong">{doc.availability_label}</p>
              </div>
            </div>

            <div>
              <h2 className="font-display text-[20px] font-medium text-navy mb-3">Biography & focus</h2>
              <p className="text-[15.5px] text-ink leading-[1.7] max-w-2xl">{doc.biography}</p>
            </div>

            <div className="flex flex-wrap gap-6 text-[14px] text-ink">
              <span className="inline-flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-teal" />
                Languages: {doc.languages.join(", ")}
              </span>
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-teal" />
                Reg. No: {doc.registration_number}
              </span>
            </div>

            <div className="bg-white border border-hairline rounded-[4px] p-6 md:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                <div className="flex items-center gap-2 text-navy">
                  <Calendar className="w-4 h-4 text-teal" />
                  <h2 className="font-display text-[17px] font-medium">Next available slots ({dateStr})</h2>
                </div>
                <Link
                  href={`/book-appointment?department=${doc.department_id}&doctor=${doc.id}`}
                  className={buttonVariants({ variant: "primary" })}
                >
                  Book appointment <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {sampleSlots.map((slot) => (
                  <Link
                    key={slot.time}
                    href={`/book-appointment?department=${doc.department_id}&doctor=${doc.id}&date=${dateStr}&slot=${slot.time}`}
                    className="px-4 py-2 border border-hairline-strong rounded-[4px] text-[13.5px] font-medium text-navy hover:border-navy hover:bg-navy hover:text-white transition-colors tabular-nums"
                  >
                    {formatTime12h(slot.time)}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
