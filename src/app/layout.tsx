import type { Metadata } from "next";
import "@/frontend/styles/globals.css";
import { LiquidGlassPointerTracker } from "@/frontend/components/common/liquid-glass-tracker";

export const metadata: Metadata = {
  title: {
    default: "Nivarana Hospital — Multi-Specialty Healthcare in Bengaluru",
    template: "%s · Nivarana Hospital",
  },
  description:
    "Nivarana Hospital combines 12 medical departments, 18 senior consultants, modular surgical suites, and 24/7 emergency care in Indiranagar, Bengaluru.",
  keywords: [
    "Nivarana Hospital",
    "multi-specialty hospital Bengaluru",
    "book doctor appointment online",
    "cardiology neurology orthopedics",
    "preventive health packages India",
  ],
  openGraph: {
    title: "Nivarana Hospital — Multi-Specialty Healthcare",
    description: "Healthcare with Compassion. Excellence in Every Step.",
    type: "website",
    locale: "en_IN",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Manrope:wght@300;400;500;600;700&family=Playfair+Display:wght@600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-canvas text-ink antialiased overflow-x-clip">
        <LiquidGlassPointerTracker />
        {children}
      </body>
    </html>
  );
}
