import Link from "next/link";
import { NivaraLogo } from "@/frontend/components/common/nivara-logo";
import type { Department, HospitalSettings } from "@/types";

export function PublicFooter({
  settings,
  departments,
}: {
  settings: HospitalSettings;
  departments: Department[];
}) {
  return (
    <footer data-footer-parallax className="bg-navy text-white border-t border-white/10">
      <div className="nivara-container py-16 md:py-20">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pb-14 border-b border-white/12">
          {/* Brand column */}
          <div className="md:col-span-4 space-y-5">
            <NivaraLogo tone="light" />
            <p className="text-[15px] text-white/75 leading-relaxed max-w-sm">
              {settings.tagline} Multi-specialty inpatient, outpatient, diagnostic, and 24/7 emergency care in Bengaluru.
            </p>
            <div className="pt-2 space-y-1.5 text-[14px] text-white/70">
              <p>{settings.address}, {settings.city_state}</p>
              <p>General desk: {settings.phone_primary}</p>
              <p className="text-gold font-medium">Emergency 24/7: {settings.phone_emergency}</p>
              <p>{settings.email}</p>
            </div>
          </div>

          {/* Hospital links */}
          <div className="md:col-span-2">
            <h3 className="text-[13px] font-medium text-white/55 mb-4">
              Hospital
            </h3>
            <ul className="space-y-2.5 text-[14px] text-white/80">
              <li><Link href="/about" className="hover:text-white transition-colors">About Nivarana</Link></li>
              <li><Link href="/doctors" className="hover:text-white transition-colors">Doctors</Link></li>
              <li><Link href="/services" className="hover:text-white transition-colors">Services & Facilities</Link></li>
              <li><Link href="/health-packages" className="hover:text-white transition-colors">Health Packages</Link></li>
              <li><Link href="/emergency" className="hover:text-white transition-colors">Emergency Info</Link></li>
              <li><Link href="/contact" className="hover:text-white transition-colors">Contact Us</Link></li>
            </ul>
          </div>

          {/* Departments */}
          <div className="md:col-span-3">
            <h3 className="text-[13px] font-medium text-white/55 mb-4">
              Departments
            </h3>
            <ul className="grid grid-cols-1 gap-2.5 text-[14px] text-white/80">
              {departments.slice(0, 6).map((dept) => (
                <li key={dept.id}>
                  <Link href={`/departments/${dept.slug}`} className="hover:text-white transition-colors">
                    {dept.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/departments" className="text-gold hover:text-white transition-colors">
                  All 12 departments →
                </Link>
              </li>
            </ul>
          </div>

          {/* Portals & Hours */}
          <div className="md:col-span-3">
            <h3 className="text-[13px] font-medium text-white/55 mb-4">
              Patient Access
            </h3>
            <ul className="space-y-2.5 text-[14px] text-white/80 mb-6">
              <li><Link href="/book-appointment" className="hover:text-white transition-colors">Book an Appointment</Link></li>
              <li><Link href="/login" className="hover:text-white transition-colors">Patient Portal Login</Link></li>
              <li><Link href="/register" className="hover:text-white transition-colors">Register as Patient</Link></li>
              <li><Link href="/admin/dashboard" className="hover:text-white transition-colors">Admin Console</Link></li>
            </ul>
            <div className="pt-4 border-t border-white/12 text-[13px] text-white/65 space-y-1">
              <p>OPD: {settings.opd_hours}</p>
              <p>Visiting: {settings.visiting_hours}</p>
            </div>
          </div>
        </div>

        {/* Legal row */}
        <div className="pt-8 flex flex-col md:flex-row md:items-center justify-between gap-4 text-[13px] text-white/55">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <span>© {new Date().getFullYear()} {settings.hospital_name}. All rights reserved.</span>
            <Link href="/privacy-policy" className="hover:text-white transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-white transition-colors">Terms & Conditions</Link>
          </div>
          <p className="text-white/45">
            Sample profiles, diagnostic reports, and reviews are illustrative entries.
          </p>
        </div>
      </div>
    </footer>
  );
}
