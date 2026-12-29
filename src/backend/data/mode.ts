export function isDemoMode(): boolean {
  return process.env.NIVARA_DEMO_MODE === "true" &&
    process.env.VERCEL_ENV !== "production" &&
    !process.env.NEXT_PUBLIC_SUPABASE_URL && !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
}
