import { MapPin, PhoneCall, Mail, Clock } from "lucide-react";
import { getSettings } from "@/backend/data/store";
import { ContactForm } from "@/frontend/components/homepage/contact-form";
import { InkBrushHeading } from "@/frontend/components/common/ink-brush-heading";

export const metadata = { title: "Contact Us" };

export default async function ContactPage() {
  const settings = await getSettings();
  return (
    <div className="bg-canvas min-h-screen">
      <section className="bg-white border-b border-hairline py-16 md:py-20">
        <div className="nivara-container max-w-3xl">
          <InkBrushHeading tone="dark" size="page" className="mb-4">
            Speak with our care coordination team.
          </InkBrushHeading>
          <p className="text-[16px] text-ink">
            Questions about appointments, health packages, corporate screenings, or visiting hours.
          </p>
        </div>
      </section>

      <section className="py-14 md:py-20">
        <div className="nivara-container grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-hairline rounded-[4px] p-7 space-y-5">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-teal shrink-0 mt-0.5" />
                <div>
                  <p className="text-[12.5px] uppercase tracking-[0.08em] text-ink-muted mb-0.5">Campus address</p>
                  <p className="font-medium text-navy">{settings.address}</p>
                  <p className="text-ink-muted text-[14.5px]">{settings.city_state}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 pt-4 border-t border-hairline">
                <PhoneCall className="w-5 h-5 text-teal shrink-0 mt-0.5" />
                <div>
                  <p className="text-[12.5px] uppercase tracking-[0.08em] text-ink-muted mb-0.5">Phone desks</p>
                  <p className="text-navy font-medium">General: {settings.phone_primary}</p>
                  <p className="text-[#8E2A2A] font-medium">Emergency 24/7: {settings.phone_emergency}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 pt-4 border-t border-hairline">
                <Mail className="w-5 h-5 text-teal shrink-0 mt-0.5" />
                <div>
                  <p className="text-[12.5px] uppercase tracking-[0.08em] text-ink-muted mb-0.5">Email</p>
                  <p className="text-navy font-medium">{settings.email}</p>
                </div>
              </div>
              <div className="flex items-start gap-3 pt-4 border-t border-hairline">
                <Clock className="w-5 h-5 text-teal shrink-0 mt-0.5" />
                <div className="text-[14.5px] text-ink space-y-1">
                  <p><strong className="font-medium text-navy">OPD:</strong> {settings.opd_hours}</p>
                  <p><strong className="font-medium text-navy">Emergency:</strong> {settings.emergency_hours}</p>
                  <p><strong className="font-medium text-navy">Visiting:</strong> {settings.visiting_hours}</p>
                </div>
              </div>
            </div>
            <a
              href="https://www.openstreetmap.org/search?query=Indiranagar+100+Feet+Road+Bengaluru"
              target="_blank"
              rel="noreferrer"
              className="block bg-navy text-white rounded-[4px] p-6 hover:bg-navy-soft transition-colors"
            >
              <p className="text-[12px] uppercase tracking-[0.12em] text-gold mb-1">Directions</p>
              <p className="font-display text-[19px] font-medium">Open campus map in OpenStreetMap →</p>
            </a>
          </div>

          <div className="lg:col-span-7 bg-white border border-hairline rounded-[4px] p-8 md:p-10">
            <h2 className="font-display text-[24px] font-medium text-navy mb-6">Send an enquiry</h2>
            <ContactForm />
          </div>
        </div>
      </section>
    </div>
  );
}
