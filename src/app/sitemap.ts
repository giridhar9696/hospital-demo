import type { MetadataRoute } from "next";
import { getDepartments, getDoctors, getPackages } from "@/backend/data/store";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://nivara-hospital.vercel.app";
  const staticRoutes = [
    "",
    "/about",
    "/departments",
    "/doctors",
    "/services",
    "/health-packages",
    "/book-appointment",
    "/contact",
    "/emergency",
    "/privacy-policy",
    "/terms",
  ].map((route) => ({ url: `${base}${route}`, lastModified: new Date() }));

  const deptRoutes = getDepartments().map((d) => ({
    url: `${base}/departments/${d.slug}`,
    lastModified: new Date(),
  }));
  const docRoutes = getDoctors().map((d) => ({
    url: `${base}/doctors/${d.slug}`,
    lastModified: new Date(),
  }));
  const pkgRoutes = getPackages().map((p) => ({
    url: `${base}/health-packages/${p.slug}`,
    lastModified: new Date(),
  }));

  return [...staticRoutes, ...deptRoutes, ...docRoutes, ...pkgRoutes];
}
