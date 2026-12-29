import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getDoctors, getSettings } from "@/backend/data/store";
import { buttonVariants } from "@/frontend/components/common/button";
import { InkBrushHeading } from "@/frontend/components/common/ink-brush-heading";

export const metadata = { title: "About Nivarana Hospital" };

export default async function AboutPage() {
  const settings = await getSettings();
  const doctors = await getDoctors();

  const values = [
    { num: "01", title: "Clinical honesty", body: "We recommend conservative care before surgery and explain diagnostic findings in plain language." },
    { num: "02", title: "Acoustic calm", body: "Separated outpatient wings, soft natural light, and unhurried slots support dignified recovery." },
    { num: "03", title: "Transparent costs", body: "Consultation fees and package inclusions are published upfront with clear itemized receipts." },
    { num: "04", title: "Patient privacy", body: "Digital medical records are isolated per patient account with strict access logging." },
  ];

  const leaders = doctors.slice(0, 3);

  return (
    <div className="bg-canvas">
      <section className="bg-white border-b border-hairline py-16 md:py-24">
        <div className="nivara-container grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <InkBrushHeading tone="dark" size="page">
              A hospital designed around clarity, precision, and rest.
            </InkBrushHeading>
            <p className="text-[16px] text-ink leading-[1.7] max-w-xl">{settings.about_intro}</p>
            <p className="text-[15.5px] text-ink leading-[1.7] max-w-xl">{settings.philosophy}</p>
          </div>
          <div className="lg:col-span-6">
            <div className="relative aspect-[4/3] rounded-[4px] overflow-hidden bg-hairline">
              <Image
                src="/images/about-campus.jpg"
                alt="Nivarana Hospital campus exterior"
                fill
                priority
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 md:py-24 border-b border-hairline">
        <div className="nivara-container grid grid-cols-1 md:grid-cols-2 gap-12">
          <div className="bg-white border border-hairline p-8 md:p-10 rounded-[4px]">
            <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-teal mb-3">Our vision</p>
            <p className="font-display text-[22px] font-light text-navy leading-[1.45]">{settings.vision}</p>
          </div>
          <div className="bg-white border border-hairline p-8 md:p-10 rounded-[4px]">
            <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-teal mb-3">Our mission</p>
            <p className="font-display text-[22px] font-light text-navy leading-[1.45]">{settings.mission}</p>
          </div>
        </div>
      </section>

      <section className="bg-navy text-white py-16 md:py-24">
        <div className="nivara-container">
          <h2 className="font-display text-[32px] md:text-[38px] font-light tracking-[-0.02em] mb-12">Core values</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/15 border-t border-white/15">
            {values.map((v) => (
              <div key={v.num} className="py-8 sm:px-6 first:sm:pl-0 last:sm:pr-0">
                <h3 className="font-display text-[19px] font-medium mb-2.5">{v.title}</h3>
                <p className="text-[14.5px] text-white/75 leading-relaxed">{v.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-white py-16 md:py-24 border-b border-hairline">
        <div className="nivara-container">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <h2 className="font-display text-[30px] md:text-[36px] font-light text-navy tracking-[-0.02em]">
                Department heads guiding patient safety.
              </h2>
            </div>
            <Link href="/doctors" className="link-underline text-[14.5px] font-medium text-navy">
              View full medical team <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {leaders.map((doc) => (
              <Link key={doc.id} href={`/doctors/${doc.slug}`} className="group block">
                <div className="photo-frame relative aspect-[3/4] bg-canvas rounded-[4px] mb-4">
                  <Image src={doc.image_url} alt={doc.full_name} fill className="object-cover object-top" />
                </div>
                <p className="text-[12.5px] text-teal font-medium">{doc.designation}</p>
                <h3 className="font-display text-[20px] font-medium text-navy mt-1">{doc.full_name}</h3>
                <p className="text-[13.5px] text-ink-muted mt-0.5">{doc.qualification}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="py-16 md:py-20">
        <div className="nivara-container flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <h2 className="font-display text-[26px] md:text-[32px] font-light text-navy mb-2">
              Quality standards and clinical governance
            </h2>
            <p className="text-[15px] text-ink max-w-2xl">
              Nivarana Hospital follows strict infection-control architecture, sterile central supply corridors, and role-based record access across every care wing.
            </p>
          </div>
          <Link href="/book-appointment" className={buttonVariants({ variant: "primary", size: "lg" })}>
            Book appointment <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
