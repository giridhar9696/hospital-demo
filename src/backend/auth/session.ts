import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { SessionUser, UserRole } from "@/types";
import { createSupabaseServerClient, isSupabaseServerConfigured } from "@/backend/supabase/server";
import { isDemoMode } from "@/backend/data/mode";

const COOKIE_NAME = "nivara_demo_session";

function signPayload(payload: string): string {
  const SECRET = process.env.DEMO_SESSION_SECRET;
  if (!isDemoMode() || !SECRET || SECRET.length < 32) throw new Error("Demo sessions are disabled or not configured");
  return crypto.createHmac("sha256", SECRET).update(payload).digest("base64url");
}

function encodeSession(user: SessionUser): string {
  const json = Buffer.from(JSON.stringify(user), "utf-8").toString("base64url");
  const sig = signPayload(json);
  return `${json}.${sig}`;
}

function decodeSession(token: string): SessionUser | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [json, sig] = parts;
  const expected = signPayload(json);
  if (
    sig.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  ) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(json, "base64url").toString("utf-8")) as SessionUser;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  if (isSupabaseServerConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("full_name, role")
          .eq("id", user.id)
          .single();
        if (profileError || !profile) throw new Error("Unable to load the authenticated profile");
        const { data: patient, error: patientError } = await supabase
          .from("patients")
          .select("id")
          .eq("profile_id", user.id)
          .maybeSingle();
        if (patientError) throw new Error("Unable to load the patient identity");
        return {
          id: user.id,
          email: user.email || "",
          full_name: profile?.full_name || user.email || "Patient",
          role: profile.role as UserRole,
          patient_id: profile.role === "patient" ? patient?.id : undefined,
          mode: "supabase",
        };
      }
    }
  }

  if (!isDemoMode()) return null;
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return decodeSession(token);
}

export async function setDemoSessionCookie(user: SessionUser) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, encodeSession(user), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
  if (isSupabaseServerConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
  }
}

export { isAdminRole, isReceptionRole, sessionHome } from "@/lib/utils";
