import Link from "next/link";
import { getPackages } from "@/backend/data/store";
import { formatINR } from "@/lib/utils";
import { buttonVariants } from "@/frontend/components/common/button";
import { InkBrushHeading } from "@/frontend/components/common/ink-brush-heading";

export const metadata = { title: "Health Packages" };

export default async function HealthPackagesPage() {
  const packages = await getPackages();
  return (
    <div className="bg-canvas min-h-screen">
      <section className="bg-white border-b border-hairline py-16 md:py-20">
        <div className="nivara-container max-w-3xl">
          <InkBrushHeading tone="dark" size="page" className="mb-5">
            Structured checkup packages with upfront INR pricing.
          </InkBrushHeading>
          <p className="text-[16px] text-ink leading-[1.65]">
            Every package includes digital lab reports inside the Patient Portal and a dedicated specialist review.
          </p>
        </div>
      </section>

      <section className="py-14 md:py-20 bg-white">
        <div className="nivara-container divide-y divide-hairline border-y border-hairline">
          {packages.map((pkg) => (
            <article key={pkg.id} className="py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-4 space-y-2">
                <p className="text-[13px] font-medium text-teal">{pkg.category}</p>
                <h2 className="font-display text-[24px] font-medium text-navy">{pkg.name}</h2>
                <p className="text-[14.5px] text-ink-muted leading-relaxed">{pkg.tagline}</p>
                <p className="text-[13px] text-ink-muted pt-1">Estimated duration: {pkg.duration_hours}</p>
              </div>
              <div className="lg:col-span-5">
                <p className="text-[13px] font-medium text-navy mb-3">Included investigations</p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-[14px] text-ink">
                  {pkg.included_tests.map((test) => (
                    <li key={test}>{test}</li>
                  ))}
                </ul>
              </div>
              <div className="lg:col-span-3 flex flex-col lg:items-end gap-4">
                <div className="flex lg:flex-col lg:items-end items-baseline gap-2.5">
                  <span className="font-display text-[32px] font-medium text-navy tabular-nums leading-none">
                    {formatINR(pkg.offer_price)}
                  </span>
                  <span className="text-[14px] text-ink-muted line-through tabular-nums">
                    {formatINR(pkg.original_price)}
                  </span>
                </div>
                <Link
                  href={`/health-packages/${pkg.slug}`}
                  className={buttonVariants({ variant: "primary", size: "md" })}
                >
                  Select package
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
