import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Check, AlertCircle } from "lucide-react";
import { getPackageBySlug } from "@/backend/data/store";
import { PackageBookCard } from "@/frontend/components/packages/package-book-card";
import { InkBrushHeading } from "@/frontend/components/common/ink-brush-heading";

export default async function PackageDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const pkg = await getPackageBySlug(slug);
  if (!pkg) notFound();

  return (
    <div className="bg-canvas min-h-screen py-12 md:py-20">
      <div className="nivara-container">
        <Link href="/health-packages" className="inline-flex items-center gap-1.5 text-[13.5px] text-ink-muted hover:text-navy mb-8">
          <ArrowLeft className="w-4 h-4" /> All health packages
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-8 space-y-10">
            <div className="border-b border-hairline pb-8">
              <p className="text-[12.5px] font-medium uppercase tracking-[0.12em] text-teal mb-2">
                {pkg.category} · Approx. {pkg.duration_hours}
              </p>
              <InkBrushHeading tone="dark" size="page" className="mb-3">
                {pkg.name}
              </InkBrushHeading>
              <p className="text-[16px] text-ink leading-[1.7] max-w-2xl">{pkg.description}</p>
            </div>

            <div>
              <h2 className="font-display text-[22px] font-medium text-navy mb-5">Included investigations</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white border border-hairline rounded-[4px] p-6">
                {pkg.included_tests.map((test) => (
                  <div key={test} className="flex items-start gap-2.5 text-[14.5px] text-ink">
                    <Check className="w-4 h-4 text-teal shrink-0 mt-0.5" />
                    <span>{test}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <h2 className="font-display text-[19px] font-medium text-navy mb-4">Preparation instructions</h2>
                <ul className="space-y-2.5 text-[14.5px] text-ink">
                  {pkg.preparation_instructions.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-gold shrink-0 mt-2" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 className="font-display text-[19px] font-medium text-navy mb-4">Exclusions</h2>
                <ul className="space-y-2.5 text-[14.5px] text-ink-muted">
                  {pkg.exclusions.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4">
            <PackageBookCard
              packageId={pkg.id}
              packageName={pkg.name}
              offerPrice={pkg.offer_price}
              originalPrice={pkg.original_price}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
