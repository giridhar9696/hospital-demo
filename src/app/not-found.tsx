import Link from "next/link";
import { NivaraLogo } from "@/frontend/components/common/nivara-logo";
import { buttonVariants } from "@/frontend/components/common/button";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center justify-center px-6 text-center">
      <NivaraLogo tone="dark" />
      <p className="text-[12.5px] uppercase tracking-[0.12em] text-teal font-medium mt-10 mb-2">404</p>
      <h1 className="font-display text-[36px] font-light text-navy mb-3">Page not found</h1>
      <p className="text-[15px] text-ink-muted max-w-md mb-8">
        The page you requested could not be located. Return to our homepage or book an appointment directly.
      </p>
      <div className="flex gap-3">
        <Link href="/" className={buttonVariants({ variant: "primary" })}>Return home</Link>
        <Link href="/book-appointment" className={buttonVariants({ variant: "secondary" })}>Book appointment</Link>
      </div>
    </div>
  );
}
