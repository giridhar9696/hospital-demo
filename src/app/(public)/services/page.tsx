import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getServices } from "@/backend/data/store";
import { buttonVariants } from "@/frontend/components/common/button";
import { InkBrushHeading } from "@/frontend/components/common/ink-brush-heading";

export const metadata = { title: "Services & Facilities" };

export default function ServicesPage() {
  const services = getServices();
  return (
    <div className="bg-canvas min-h-screen">
      <section className="bg-white border-b border-hairline py-16 md:py-20">
        <div className="nivara-container max-w-3xl">
          <InkBrushHeading tone="dark" size="page" className="mb-5">
            Clinical infrastructure built for calm, accurate treatment.
          </InkBrushHeading>
          <p className="text-[16px] text-ink leading-[1.65]">
            Explore Nivarana&apos;s outpatient clinics, private recovery suites, modular operating theatres, automated pathology lab, imaging suites, and 24-hour emergency services.
          </p>
        </div>
      </section>

      <section className="py-14 md:py-20">
        <div className="nivara-container space-y-10">
          {services.map((svc, idx) => (
            <article
              key={svc.id}
              className="bg-white border border-hairline rounded-[4px] overflow-hidden grid grid-cols-1 lg:grid-cols-12"
            >
              <div className={`lg:col-span-6 relative aspect-[16/10] lg:aspect-auto lg:min-h-[340px] ${idx % 2 === 1 ? "lg:order-2" : ""}`}>
                <Image src={svc.image_url} alt={svc.name} fill className="object-cover" />
              </div>
              <div className="lg:col-span-6 p-8 md:p-12 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-[12px] text-ink-muted mb-4">
                    <span className="uppercase tracking-[0.1em] text-teal font-medium">{svc.kind}</span>
                    <span>{svc.location_label}</span>
                  </div>
                  <h2 className="font-display text-[26px] md:text-[30px] font-light text-navy mb-3 tracking-[-0.02em]">
                    {svc.name}
                  </h2>
                  <p className="text-[15px] text-ink leading-relaxed mb-6">{svc.description}</p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-t border-hairline pt-5">
                    {svc.highlights.map((h) => (
                      <li key={h} className="flex items-center gap-2 text-[14px] text-ink-strong">
                        <span className="w-1.5 h-1.5 rounded-full bg-gold shrink-0" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="mt-8 pt-5 border-t border-hairline flex flex-wrap items-center justify-between gap-4">
                  <span className="text-[13.5px] text-ink-muted">{svc.operating_hours}</span>
                  <Link href="/book-appointment" className={buttonVariants({ variant: "secondary", size: "sm" })}>
                    Book visit <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
