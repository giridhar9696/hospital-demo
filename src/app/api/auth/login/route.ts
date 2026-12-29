import { NextRequest, NextResponse } from "next/server";
import { getStore } from "@/backend/data/store";
import { setDemoSessionCookie, sessionHome } from "@/backend/auth/session";
import { isDemoMode } from "@/backend/data/mode";
import { createSupabaseServerClient, isSupabaseServerConfigured } from "@/backend/supabase/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Explicit demo quick-access button flow (only when Supabase is not configured)
    if (body.demoRole && isDemoMode()) {
      const store = await getStore();
      if (body.demoRole === "admin") {
        const admin = store.profiles.find((p) => p.role === "super_admin")!;
        await setDemoSessionCookie({
          id: admin.id,
          email: admin.email,
          full_name: admin.full_name,
          role: "super_admin",
          mode: "demo",
        });
        return NextResponse.json({ redirect: "/admin/dashboard" });
      }
      const patientProfile = store.profiles.find((p) => p.role === "patient")!;
      const patient = store.patients.find((p) => p.profile_id === patientProfile.id);
      await setDemoSessionCookie({
        id: patientProfile.id,
        email: patientProfile.email,
        full_name: patientProfile.full_name,
        role: "patient",
        patient_id: patient?.id,
        mode: "demo",
      });
      return NextResponse.json({ redirect: "/patient/dashboard" });
    }

    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!email || password.length < 6) {
      return NextResponse.json({ error: "Enter a valid email and password (min 6 characters)." }, { status: 400 });
    }

    if (isSupabaseServerConfigured()) {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error || !data.user) {
          return NextResponse.json({ error: error?.message || "Invalid credentials" }, { status: 401 });
        }
        const { data: profile, error: profileError } = await supabase.from("profiles").select("role").eq("id", data.user.id).single();
        if (profileError || !profile) return NextResponse.json({ error: "Account profile is unavailable." }, { status: 503 });
        const redirect = sessionHome(profile.role);
        return NextResponse.json({ redirect });
      }
    }

    if (!isDemoMode()) return NextResponse.json({ error: "Authentication is not configured." }, { status: 503 });
    // Explicit local demo lookup.
    const store = await getStore();
    const existing = store.profiles.find((p) => p.email.toLowerCase() === email);
    if (!existing) {
      return NextResponse.json(
        { error: "No account found for that email. Use Quick Portal Access or register a new account." },
        { status: 401 }
      );
    }
    const patient = store.patients.find((p) => p.profile_id === existing.id);
    await setDemoSessionCookie({
      id: existing.id,
      email: existing.email,
      full_name: existing.full_name,
      role: existing.role,
      patient_id: patient?.id,
      mode: "demo",
    });
    return NextResponse.json({
      redirect: sessionHome(existing.role),
    });
  } catch {
    return NextResponse.json({ error: "Unable to sign in right now." }, { status: 500 });
  }
}
