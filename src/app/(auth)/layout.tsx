import Link from "next/link";
import Image from "next/image";
import { NivaraLogo } from "@/frontend/components/common/nivara-logo";
import '@/frontend/styles/management.css';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="management-theme min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-canvas">
      <div className="lg:col-span-6 xl:col-span-5 flex flex-col justify-between p-6 sm:p-10 md:p-14 bg-white border-r border-hairline">
        <div>
          <Link href="/">
            <NivaraLogo tone="dark" />
          </Link>
        </div>
        <div className="my-12 max-w-md w-full mx-auto lg:mx-0">{children}</div>
        <div className="text-[12.5px] text-ink-muted flex flex-wrap gap-4">
          <Link href="/" className="hover:text-navy">← Back to website</Link>
          <Link href="/privacy-policy" className="hover:text-navy">Privacy Policy</Link>
        </div>
      </div>
      <div className="management-auth-art hidden lg:block lg:col-span-6 xl:col-span-7 relative bg-navy">
        <Image
          src="/images/hero-atrium.jpg"
          alt="Nivarana Hospital main atrium"
          fill
          priority
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-deep/85 via-navy-deep/35 to-transparent" />
        <div className="absolute bottom-14 left-14 right-14 text-white max-w-lg">
          <p className="text-[12px] uppercase tracking-[0.14em] text-gold mb-3">
            Digital Patient Services
          </p>
          <p className="font-display text-[30px] font-light leading-[1.2] tracking-[-0.02em]">
            Appointments, verified lab reports, and itemized receipts in one quiet private portal.
          </p>
        </div>
      </div>
    </div>
  );
}
