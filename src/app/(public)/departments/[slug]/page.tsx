import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { getDepartmentBySlug, getDoctors } from "@/backend/data/store";
import { formatINR } from "@/lib/utils";
import { buttonVariants } from "@/frontend/components/common/button";
import { InkBrushHeading } from "@/frontend/components/common/ink-brush-heading";

export default async function DepartmentDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const dept = await getDepartmentBySlug(slug);
  if (!dept) notFound();

  const docs = (await getDoctors()).filter((d) => d.department_id === dept.id);

  return (
    <div className="bg-canvas min-h-screen">
      <section className="bg-white border-b border-hairline py-14 md:py-20">
        <div className="nivara-container">
          <Link href="/departments" className="inline-flex items-center gap-1.5 text-[13.5px] text-ink-muted hover:text-navy mb-8">
            <ArrowLeft className="w-4 h-4" /> All departments
          </Link>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-6 space-y-5">
              <p className="text-[12.5px] font-medium uppercase tracking-[0.12em] text-teal">
                {dept.category} · {dept.floor_wing}
              </p>
              <InkBrushHeading tone="dark" size="page">
                {dept.name}
              </InkBrushHeading>
              <p className="text-[16px] text-ink leading-[1.7] max-w-xl">
                {dept.description}
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  href={`/book-appointment?department=${dept.id}`}
                  className={buttonVariants({ variant: "primary", size: "lg" })}
                >
                  Book {dept.name} visit <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
            <div className="lg:col-span-6">
              <div className="relative aspect-[16/10] rounded-[4px] overflow-hidden bg-hairline">
                <Image src={dept.image_url} alt={dept.name} fill className="object-cover" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 md:py-20 border-b border-hairline">
        <div className="nivara-container grid grid-cols-1 md:grid-cols-3 gap-10">
          <div>
            <h2 className="font-display text-[20px] font-medium text-navy mb-5 pb-3 border-b border-hairline">
              Treatments & diagnostics
            </h2>
            <ul className="space-y-3">
              {dept.treatments.map((t) => (
                <li key={t} className="flex items-start gap-2.5 text-[14.5px] text-ink">
                  <Check className="w-4 h-4 text-teal shrink-0 mt-0.5" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-display text-[20px] font-medium text-navy mb-5 pb-3 border-b border-hairline">
              Conditions managed
            </h2>
            <ul className="space-y-2.5">
              {dept.conditions.map((c) => (
                <li key={c} className="text-[14.5px] text-ink border-b border-hairline/60 pb-2">{c}</li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="font-display text-[20px] font-medium text-navy mb-5 pb-3 border-b border-hairline">
              Department facilities
            </h2>
            <ul className="space-y-2.5">
              {dept.facilities.map((f) => (
                <li key={f} className="flex items-center gap-2.5 text-[14.5px] text-ink">
                  <span className="w-1.5 h-1.5 rounded-full bg-gold shrink-0" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {docs.length > 0 && (
        <section className="bg-white py-16 md:py-20 border-b border-hairline">
          <div className="nivara-container">
            <h2 className="font-display text-[28px] font-light text-navy mb-10">
              Specialists in {dept.name}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
              {docs.map((doc) => (
                <article key={doc.id} className="border border-hairline rounded-[4px] overflow-hidden bg-canvas flex flex-col">
                  <Link href={`/doctors/${doc.slug}`} className="photo-frame relative aspect-[4/3] bg-[#EDF1F3] block">
                    <Image src={doc.image_url} alt={doc.full_name} fill className="object-cover object-top" />
                  </Link>
                  <div className="p-6 flex-1 flex flex-col">
                    <h3 className="font-display text-[19px] font-medium text-navy">{doc.full_name}</h3>
                    <p className="text-[13.5px] text-teal font-medium mt-0.5">{doc.qualification}</p>
                    <p className="text-[13.5px] text-ink-muted mt-2 mb-5">{doc.experience_years} years experience · {doc.availability_label}</p>
                    <div className="mt-auto pt-4 border-t border-hairline flex items-center justify-between">
                      <span className="font-medium text-navy tabular-nums">{formatINR(doc.consultation_fee)}</span>
                      <Link
                        href={`/book-appointment?department=${dept.id}&doctor=${doc.id}`}
                        className="text-[13.5px] font-medium text-navy hover:text-teal"
                      >
                        Book slot →
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {dept.faqs.length > 0 && (
        <section className="py-16 md:py-20">
          <div className="nivara-container max-w-3xl">
            <h2 className="font-display text-[26px] font-light text-navy mb-8">Common questions</h2>
            <div className="divide-y divide-hairline border-y border-hairline">
              {dept.faqs.map((faq) => (
                <div key={faq.question} className="py-5">
                  <h3 className="font-display text-[16.5px] font-medium text-navy mb-2">{faq.question}</h3>
                  <p className="text-[14.5px] text-ink leading-relaxed">{faq.answer}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
