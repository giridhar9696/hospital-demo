import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { registerSchema } from "@/backend/validations";
import { mutateStore } from "@/backend/data/store";
import { setDemoSessionCookie } from "@/backend/auth/session";
import { createSupabaseServerClient, isSupabaseServerConfigured } from "@/backend/supabase/server";
import { isDemoMode } from "@/backend/data/mode";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid input" }, { status: 400 });
    }
    const { full_name, email, phone, password } = parsed.data;

    if (isSupabaseServerConfigured()) {
      const supabase = await createSupabaseServerClient();
      if (supabase) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name, phone } },
        });
        if (error || !data.user) {
          return NextResponse.json({ error: error?.message || "Registration failed" }, { status: 400 });
        }
        return NextResponse.json({ redirect: data.session ? "/patient/dashboard" : "/login", requires_confirmation: !data.session });
      }
    }

    if (!isDemoMode()) return NextResponse.json({ error: "Registration is not configured." }, { status: 503 });
    const result = mutateStore((store) => {
      const exists = store.profiles.find((p) => p.email.toLowerCase() === email.toLowerCase());
      if (exists) return { error: "An account with this email already exists." };
      const now = new Date().toISOString();
      const userId = `user-${crypto.randomUUID().slice(0, 8)}`;
      const patientId = `pat-${crypto.randomUUID().slice(0, 8)}`;
      store.profiles.push({
        id: userId,
        email,
        full_name,
        phone,
        role: "patient",
        created_at: now,
        updated_at: now,
      });
      store.patients.unshift({
        id: patientId,
        profile_id: userId,
        patient_code: `NVR-P${1100 + store.patients.length + 1}`,
        full_name,
        email,
        phone,
        date_of_birth: "",
        gender: "Prefer not to say",
        blood_group: "Not set",
        address: "",
        emergency_contact_name: "",
        emergency_contact_phone: "",
        is_active: true,
        created_at: now,
        updated_at: now,
      });
      return { userId, patientId };
    });

    if ("error" in result && result.error) {
      return NextResponse.json({ error: result.error }, { status: 409 });
    }

    await setDemoSessionCookie({
      id: result.userId!,
      email,
      full_name,
      role: "patient",
      patient_id: result.patientId,
      mode: "demo",
    });

    return NextResponse.json({ redirect: "/patient/dashboard" }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Unable to complete registration." }, { status: 500 });
  }
}
