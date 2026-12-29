import Image from "next/image";
import Link from "next/link";
import { ArrowRight, PhoneCall, Clock, MapPin } from "lucide-react";
import {
  getDepartments,
  getDoctors,
  getPackages,
  getPublishedTestimonials,
  getServices,
  getSettings,
} from "@/backend/data/store";
import { formatINR } from "@/lib/utils";
import { buttonVariants } from "@/frontend/components/common/button";
import { InkBrushHeading } from "@/frontend/components/common/ink-brush-heading";
import { StatsStrip } from "@/frontend/components/homepage/stats-strip";
import { DepartmentsPreview } from "@/frontend/components/homepage/departments-preview";
import { ContactForm } from "@/frontend/components/homepage/contact-form";

const FACILITY_STACK_IDS = [
  "svc-ipd",
  "svc-ot",
  "svc-diagnostics",
  "svc-icu",
  "svc-lab",
  "svc-pharmacy",
];

const CARE_STANDARDS = [
  {
    title: "Senior specialist consultations",
    description:
      "Every outpatient visit is led by credentialed consultants with 8 to 21 years of clinical practice across core specialties.",
  },
  {
    title: "Unhurried appointment scheduling",
    description:
      "Structured 20 to 30 minute slots reduce waiting-room crowding so physicians can review history and answer questions thoroughly.",
  },
  {
    title: "Quiet architectural recovery",
    description:
      "Acoustic oak paneling, daylight inpatient suites, and separated diagnostic wings reduce stress during hospital stays.",
  },
  {
    title: "Private digital records",
    description:
      "Diagnostic reports, visit summaries, and itemized receipts stay isolated per authenticated patient account.",
  },
  {
    title: "Upfront INR fee clarity",
    description:
      "Consultation charges and preventive health package inclusions are published openly before confirmation.",
  },
  {
    title: "Continuous acute readiness",
    description:
      "Round-the-clock emergency physicians with direct elevator access to CT, MRI, intensive care, and surgical theatres.",
  },
];

export default async function HomePage() {
  const settings = await getSettings();
  const departments = await getDepartments();
  const doctors = await getDoctors();
  const featuredDoctors = doctors.filter((d) => d.is_featured).slice(0, 4);
  const services = getServices();
  const stackedFacilities = FACILITY_STACK_IDS.map((id) =>
    services.find((s) => s.id === id)
  ).filter(Boolean) as typeof services;
  const packages = (await getPackages()).slice(0, 6);
  const testimonials = (await getPublishedTestimonials()).slice(0, 3);

  const numericPatients = Number(settings.stats.patients_served.replace(/[^0-9]/g, "")) || 24500;

  return (
    <div className="bg-canvas">
      {/* 1. HERO — Full-bleed architectural atrium + Radiant RR Bold display typography */}
      <section
        data-parallax-section
        className="relative min-h-[calc(100svh-72px)] max-h-[880px] flex items-end bg-navy-deep overflow-hidden"
      >
        <div
          data-parallax-layer
          data-speed="-0.1"
          className="absolute inset-0 scale-105"
        >
          <Image
            src="/images/hero-atrium.jpg"
            alt="Nivarana Hospital main architectural atrium in morning daylight"
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/90 via-navy-deep/44 to-navy-deep/12" />
          <div className="absolute inset-0 bg-gradient-to-r from-navy-deep/78 via-navy-deep/24 to-transparent" />
        </div>

        <div className="relative z-10 nivara-container w-full py-16 md:py-24">
          <div className="max-w-3xl">
            <InkBrushHeading tone="light" size="hero" splitHero className="mb-6">
              {settings.hero_headline}
            </InkBrushHeading>
            <p className="text-[16px] md:text-[18px] text-white/88 leading-[1.6] max-w-2xl mb-9">
              {settings.hero_subheadline}
            </p>
            <div className="flex flex-col sm:flex-row sm:items-center gap-3.5">
              <Link
                href="/book-appointment"
                className={buttonVariants({ variant: "inverse", size: "lg" })}
              >
                Book an appointment
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/departments"
                className={buttonVariants({ variant: "inverseOutline", size: "lg" })}
              >
                Explore departments
              </Link>
            </div>
          </div>

          <div className="mt-14 pt-6 border-t border-white/20 flex flex-wrap items-center justify-between gap-4 text-[13.5px] text-white/82">
            <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
              <span className="inline-flex items-center gap-2">
                <PhoneCall className="w-4 h-4 text-gold" />
                24/7 Emergency <strong className="font-medium text-white tabular-nums">{settings.phone_emergency}</strong>
              </span>
              <span className="inline-flex items-center gap-2">
                <Clock className="w-4 h-4 text-gold" />
                OPD {settings.opd_hours}
              </span>
            </div>
            <span className="text-white/70">{settings.address}, Bengaluru</span>
          </div>
        </div>
      </section>

      {/* 2. HOSPITAL STATISTICS — GSAP animated counters on clean hairline strip */}
      <StatsStrip
        stats={[
          { value: settings.stats.doctors, label: "Senior consultants" },
          { value: settings.stats.departments, label: "Clinical departments" },
          { value: numericPatients, suffix: "+", label: "Patients cared for" },
          { value: settings.stats.years_experience, suffix: " yrs", label: "Years of clinical care" },
        ]}
      />

      {/* 3. ABOUT NIVARA — Asymmetric editorial split (zero boxes) */}
      <section className="bg-canvas py-20 md:py-28">
        <div className="nivara-container grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          <div className="lg:col-span-6">
            <div className="photo-frame relative aspect-[4/3] bg-hairline rounded-[4px]">
              <Image
                src="/images/about-campus.jpg"
                alt="Nivarana Hospital limestone and glass campus exterior"
                fill
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover"
              />
            </div>
          </div>
          <div className="lg:col-span-6 space-y-6">
            <h2 className="font-display text-[32px] md:text-[42px] font-light leading-[1.14] tracking-[-0.024em] text-navy">
              Built around calm architecture and clinical clarity.
            </h2>
            <p className="text-[16px] text-ink leading-[1.7] max-w-xl">
              {settings.about_intro}
            </p>

            <div className="pt-6 border-t border-hairline grid grid-cols-1 sm:grid-cols-2 gap-8">
              <div>
                <h3 className="font-display text-[15px] font-semibold text-navy mb-2">Vision</h3>
                <p className="text-[14.5px] text-ink leading-relaxed">{settings.vision}</p>
              </div>
              <div>
                <h3 className="font-display text-[15px] font-semibold text-navy mb-2">Mission</h3>
                <p className="text-[14.5px] text-ink leading-relaxed">{settings.mission}</p>
              </div>
            </div>

            <div className="pt-3">
              <Link href="/about" className={buttonVariants({ variant: "secondary", size: "md" })}>
                Read about our hospital
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4. MEDICAL DEPARTMENTS — Open editorial ledger (no repeated card boxes) */}
      <section className="bg-white py-20 md:py-28 border-t border-hairline">
        <div className="nivara-container">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <h2 className="font-display text-[32px] md:text-[42px] font-light leading-[1.14] tracking-[-0.024em] text-navy max-w-xl">
              Twelve coordinated specialties under one roof.
            </h2>
            <Link href="/departments" className={buttonVariants({ variant: "secondary", size: "md" })}>
              View all departments
            </Link>
          </div>

          <DepartmentsPreview departments={departments} />
        </div>
      </section>

      {/* 5. FEATURED DOCTORS — Borderless studio portraits with tactile buttons */}
      <section className="bg-canvas py-20 md:py-28 border-t border-hairline">
        <div className="nivara-container">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <h2 className="font-display text-[32px] md:text-[42px] font-light leading-[1.14] tracking-[-0.024em] text-navy max-w-xl">
              Consult senior physicians directly.
            </h2>
            <Link href="/doctors" className={buttonVariants({ variant: "primary", size: "md" })}>
              Browse all {doctors.length} doctors
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {featuredDoctors.map((doc) => (
              <article key={doc.id} className="group flex flex-col">
                <Link href={`/doctors/${doc.slug}`} className="photo-frame relative aspect-[3/4] bg-[#EDF1F3] rounded-[4px] mb-5 block">
                  <Image
                    src={doc.image_url}
                    alt={doc.full_name}
                    fill
                    sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                    className="object-cover object-top"
                  />
                </Link>
                <div className="flex-1 flex flex-col">
                  <p className="text-[13px] font-medium text-teal mb-1">
                    {doc.department_name}
                  </p>
                  <h3 className="font-display text-[20px] font-medium text-navy tracking-[-0.015em] mb-1">
                    <Link href={`/doctors/${doc.slug}`} className="hover:text-teal transition-colors">
                      {doc.full_name}
                    </Link>
                  </h3>
                  <p className="text-[13.5px] text-ink-muted mb-1">{doc.qualification}</p>
                  <p className="text-[13.5px] text-ink mb-5">{doc.experience_years} years experience</p>
                  <div className="mt-auto pt-4 border-t border-hairline space-y-3">
                    <div className="flex items-center justify-between text-[14px]">
                      <span className="text-ink-muted">Consultation</span>
                      <span className="font-medium text-navy tabular-nums">
                        {formatINR(doc.consultation_fee)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <Link
                        href={`/doctors/${doc.slug}`}
                        className={buttonVariants({ variant: "secondary", size: "sm", className: "w-full" })}
                      >
                        Profile
                      </Link>
                      <Link
                        href={`/book-appointment?department=${doc.department_id}&doctor=${doc.id}`}
                        className={buttonVariants({ variant: "primary", size: "sm", className: "w-full" })}
                      >
                        Book
                      </Link>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 6. CINEMATIC STICKY CARD STACK — Hospital Facilities */}
      <section className="bg-white py-20 md:py-28 border-t border-hairline">
        <div className="nivara-container">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-14">
            <h2 className="font-display text-[32px] md:text-[42px] font-light leading-[1.14] tracking-[-0.024em] text-navy max-w-xl">
              Spaces engineered for calm clinical precision.
            </h2>
            <Link href="/services" className={buttonVariants({ variant: "secondary", size: "md" })}>
              All services & facilities
            </Link>
          </div>

          <div data-sticky-stack className="space-y-8 md:space-y-10">
            {stackedFacilities.map((facility) => (
              <article
                key={facility.id}
                data-stack-card
                className="lg:sticky lg:top-[104px] bg-canvas rounded-[4px] overflow-hidden grid grid-cols-1 lg:grid-cols-12 border border-hairline"
              >
                <div className="lg:col-span-7 relative aspect-[16/10] lg:aspect-auto lg:min-h-[430px] bg-navy/5">
                  <Image
                    src={facility.image_url}
                    alt={facility.name}
                    fill
                    sizes="(min-width: 1024px) 58vw, 100vw"
                    className="object-cover"
                  />
                </div>
                <div className="lg:col-span-5 p-8 md:p-12 flex flex-col justify-between bg-canvas">
                  <div>
                    <p className="text-[13px] text-ink-muted mb-5">
                      {facility.location_label}
                    </p>
                    <h3 className="font-display text-[26px] md:text-[32px] font-light text-navy tracking-[-0.02em] mb-4">
                      {facility.name}
                    </h3>
                    <p className="text-[15px] text-ink leading-relaxed mb-7">
                      {facility.description}
                    </p>
                    <ul className="space-y-2.5 border-t border-hairline pt-6 text-[14px] text-ink-strong">
                      {facility.highlights.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="mt-8 pt-5 border-t border-hairline flex items-center justify-between gap-4 text-[13px] text-ink-muted">
                    <span>{facility.operating_hours}</span>
                    <Link href="/services" className={buttonVariants({ variant: "secondary", size: "sm" })}>
                      View details
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 7. STANDARDS OF CARE — Deep Navy open 2-column ledger (no boxed grid cells) */}
      <section className="bg-navy text-white py-20 md:py-28">
        <div className="nivara-container grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
          <div className="lg:col-span-5 lg:sticky lg:top-[112px] lg:self-start space-y-5">
            <h2 className="font-display text-[32px] md:text-[42px] font-light leading-[1.14] tracking-[-0.024em] text-white">
              Why families choose Nivarana for routine and acute care.
            </h2>
            <p className="text-[15.5px] text-white/75 leading-relaxed max-w-md">
              We designed the physical building and the digital scheduling system together around shorter waits, clearer explanations, and dependable clinical follow-through.
            </p>
          </div>
          <div className="lg:col-span-7 divide-y divide-white/15 border-t border-white/15">
            {CARE_STANDARDS.map((item) => (
              <div key={item.title} className="py-7 grid grid-cols-1 sm:grid-cols-12 gap-3">
                <h3 className="sm:col-span-5 font-display text-[19px] font-medium text-white">
                  {item.title}
                </h3>
                <p className="sm:col-span-7 text-[15px] text-white/78 leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. HEALTH PACKAGES — Architectural INR fee ledger (replaces SaaS 3-col cards) */}
      <section className="bg-white py-20 md:py-28 border-b border-hairline">
        <div className="nivara-container">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <h2 className="font-display text-[32px] md:text-[42px] font-light leading-[1.14] tracking-[-0.024em] text-navy max-w-xl">
              Preventive health packages with upfront INR fees.
            </h2>
            <Link href="/health-packages" className={buttonVariants({ variant: "secondary", size: "md" })}>
              Compare all packages
            </Link>
          </div>

          <div className="divide-y divide-hairline border-y border-hairline">
            {packages.map((pkg) => (
              <div
                key={pkg.id}
                className="py-7 md:py-8 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-center"
              >
                <div className="lg:col-span-4">
                  <h3 className="font-display text-[21px] font-medium text-navy">
                    {pkg.name}
                  </h3>
                  <p className="text-[14px] text-ink-muted mt-1">{pkg.tagline}</p>
                </div>
                <div className="lg:col-span-4 text-[14px] text-ink leading-relaxed">
                  <p>{pkg.included_tests.slice(0, 4).join(", ")}{pkg.included_tests.length > 4 ? ` and ${pkg.included_tests.length - 4} more investigations` : ""}</p>
                  <p className="text-ink-muted text-[13px] mt-1">Duration: {pkg.duration_hours}</p>
                </div>
                <div className="lg:col-span-2 flex lg:flex-col lg:items-end gap-2">
                  <span className="font-display text-[26px] font-medium text-navy tabular-nums leading-none">
                    {formatINR(pkg.offer_price)}
                  </span>
                  <span className="text-[13.5px] text-ink-muted line-through tabular-nums">
                    {formatINR(pkg.original_price)}
                  </span>
                </div>
                <div className="lg:col-span-2 flex lg:justify-end">
                  <Link
                    href={`/health-packages/${pkg.slug}`}
                    className={buttonVariants({ variant: "secondary", size: "sm" })}
                  >
                    View package
                  </Link>
                </div>
              </div>
            ))}
          </div>
          <p className="mt-5 text-[13px] text-ink-muted">
            Preventive package pricing and inclusions are subject to clinical consultation guidelines.
          </p>
        </div>
      </section>

      {/* 9. PATIENT TESTIMONIALS — Open hairline quote band (no boxed cards or star clutter) */}
      <section className="bg-canvas py-20 md:py-28 border-b border-hairline">
        <div className="nivara-container">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <h2 className="font-display text-[32px] md:text-[40px] font-light leading-[1.15] tracking-[-0.024em] text-navy">
              Experiences from our care wings.
            </h2>
            <span className="text-[13px] text-ink-muted">
              Illustrative sample feedback
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-hairline border-t border-hairline">
            {testimonials.map((item) => (
              <blockquote
                key={item.id}
                className="py-8 md:py-10 md:px-8 first:md:pl-0 last:md:pr-0 flex flex-col justify-between gap-8"
              >
                <p className="text-[16px] text-ink-strong leading-[1.68]">
                  &ldquo;{item.comment}&rdquo;
                </p>
                <footer className="text-[13.5px]">
                  <p className="font-medium text-navy">{item.display_name}</p>
                  <p className="text-ink-muted">{item.department_name}</p>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* 10. CONTACT & LOCATION */}
      <section className="bg-white py-20 md:py-28">
        <div className="nivara-container grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          <div className="lg:col-span-5 space-y-6">
            <h2 className="font-display text-[32px] md:text-[40px] font-light leading-[1.15] tracking-[-0.024em] text-navy">
              Reach our patient relations desk.
            </h2>
            <div className="space-y-5 pt-2 text-[15px] text-ink">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-teal shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-navy">{settings.address}</p>
                  <p className="text-ink-muted">{settings.city_state}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <PhoneCall className="w-5 h-5 text-teal shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-navy">General: {settings.phone_primary}</p>
                  <p className="text-[#8E2A2A] font-medium">Emergency 24/7: {settings.phone_emergency}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-teal shrink-0 mt-0.5" />
                <div>
                  <p>OPD: {settings.opd_hours}</p>
                  <p className="text-ink-muted">Visiting: {settings.visiting_hours}</p>
                </div>
              </div>
            </div>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link href="/book-appointment" className={buttonVariants({ variant: "primary", size: "md" })}>
                Book appointment
              </Link>
              <a
                href="https://www.openstreetmap.org/search?query=Indiranagar+100+Feet+Road+Bengaluru"
                target="_blank"
                rel="noreferrer"
                className={buttonVariants({ variant: "secondary", size: "md" })}
              >
                Open directions map
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            <ContactForm compact />
          </div>
        </div>
      </section>
    </div>
  );
}
