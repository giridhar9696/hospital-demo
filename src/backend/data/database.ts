import { createSupabaseServerClient } from "@/backend/supabase/server";
import { createInitialSeed } from "@/backend/data/seed";
import type { NivaraStore, DoctorSchedule } from "@/types";

export async function database() {
  const client = await createSupabaseServerClient();
  if (!client) throw new Error("Database is not configured. Operational data is unavailable.");
  return client;
}

export async function readRows<T>(table: string): Promise<T[]> {
  const db = await database();
  const { data, error } = await db.from(table).select("*");
  if (error) throw new Error(`Unable to read ${table}: ${error.code}`);
  return data as T[];
}

export async function insertRow<T>(table: string, values: object): Promise<T> {
  const db = await database();
  const { data, error } = await db.from(table).insert(values).select().single();
  if (error) throw new Error(`Unable to save ${table}: ${error.code}`);
  return data as T;
}

export async function updateRow<T>(table: string, id: string, values: object): Promise<T | null> {
  const db = await database();
  const { data, error } = await db.from(table).update(values).eq("id", id).select().maybeSingle();
  if (error) throw new Error(`Unable to update ${table}: ${error.code}`);
  return data as T | null;
}

export async function callDatabase<T>(name: string, values: Record<string, unknown>): Promise<T> {
  const db = await database();
  const { data, error } = await db.rpc(name, values);
  if (error) throw new DatabaseOperationError(error.code);
  return data as T;
}

export class DatabaseOperationError extends Error {
  constructor(public readonly code: string) { super(`Database operation failed: ${code}`); }
}

export async function databaseDoctors(): Promise<NivaraStore["doctors"]> {
  const [doctors, schedules, departments] = await Promise.all([
    readRows<NivaraStore["doctors"][number]>("doctors"),
    readRows<DoctorSchedule & { doctor_id: string }>("doctor_schedules"),
    readRows<NivaraStore["departments"][number]>("departments"),
  ]);
  return doctors.map((doctor) => ({ ...doctor,
    department_name: departments.find((d) => d.id === doctor.department_id)?.name,
    schedules: schedules.filter((s) => s.doctor_id === doctor.id).map((s) => ({ ...s,
      start_time: s.start_time.slice(0, 5), end_time: s.end_time.slice(0, 5) })),
  }));
}

export async function databaseSettings(): Promise<NivaraStore["settings"]> {
  const rows = await readRows<NivaraStore["settings"] & { website_content?: object }>("hospital_settings");
  if (!rows[0]) throw new Error("Hospital settings have not been configured.");
  // These defaults are public copy only. Patient and operational data never use seed fallback.
  const defaults = createInitialSeed().settings;
  return { ...defaults, ...rows[0], ...rows[0].website_content,
    stats: { ...defaults.stats, ...rows[0].stats } };
}

export async function getDatabaseStore(): Promise<NivaraStore> {
  const [profiles, patients, departments, doctors, packages, appointments, packageBookings,
    reports, payments, feedback, messages, settings, audit] = await Promise.all([
    readRows<NivaraStore["profiles"][number]>("profiles"),
    readRows<NivaraStore["patients"][number]>("patients"),
    readRows<NivaraStore["departments"][number]>("departments"), databaseDoctors(),
    readRows<NivaraStore["packages"][number]>("health_packages"),
    readRows<NivaraStore["appointments"][number]>("appointments"),
    readRows<NivaraStore["package_bookings"][number]>("package_bookings"),
    callDatabase<NivaraStore["medical_reports"]>("read_own_reports", {}),
    readRows<NivaraStore["payments"][number]>("payments"),
    readRows<NivaraStore["feedback"][number]>("feedback"),
    readRows<NivaraStore["contact_messages"][number]>("contact_messages"), databaseSettings(),
    readRows<NivaraStore["audit_logs"][number]>("audit_logs"),
  ]);
  return { profiles, patients: patients.map((p) => ({ ...p, profile_id: p.profile_id ?? "", email: p.email ?? "",
    date_of_birth: p.date_of_birth ?? "", blood_group: p.blood_group ?? "", address: p.address ?? "",
    emergency_contact_name: p.emergency_contact_name ?? "", emergency_contact_phone: p.emergency_contact_phone ?? "" })),
    departments, doctors, packages, settings, services: createInitialSeed().services,
    appointments: appointments.map((a) => ({ ...a, slot_time: a.slot_time.slice(0, 5),
      doctor_name: doctors.find((d) => d.id === a.doctor_id)?.full_name ?? "Doctor",
      department_name: departments.find((d) => d.id === a.department_id)?.name ?? "Department" })),
    package_bookings: packageBookings.map((b) => ({ ...b, package_name: packages.find((p) => p.id === b.package_id)?.name ?? "Package" })),
    medical_reports: reports.map((r) => ({ ...r, patient_name: patients.find((p) => p.id === r.patient_id)?.full_name ?? "Patient" })),
    payments: payments.map((p) => ({ ...p, patient_name: patients.find((x) => x.id === p.patient_id)?.full_name ?? "Patient" })),
    feedback, contact_messages: messages, audit_logs: audit };
}
