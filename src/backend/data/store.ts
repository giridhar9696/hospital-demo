import { isDemoMode } from "@/backend/data/mode";
import { isSupabaseServerConfigured } from "@/backend/supabase/server";
import { getDatabaseStore, readRows, databaseDoctors, databaseSettings, callDatabase, insertRow, database } from "@/backend/data/database";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type {
  Appointment,
  AppointmentStatus,
  AuditLog,
  ContactMessage,
  Department,
  Doctor,
  FeedbackItem,
  HealthPackage,
  HospitalSettings,
  MedicalReport,
  NivaraStore,
  PackageBooking,
  PaymentRecord,
  ServiceFacility,
  UserRole,
} from "@/types";
import { createInitialSeed } from "@/backend/data/seed";
import { generateTimeSlots, slugify } from "@/lib/utils";

const DATA_DIR = process.env.NIVARA_DEMO_DATA_DIR || path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "nivara-demo.json");

const globalForStore = globalThis as unknown as {
  __nivaranaStore?: NivaraStore;
  __nivaranaStoreMtime?: number;
};

function ensureStore(): NivaraStore {
  if (!isDemoMode()) throw new Error("Demo persistence is disabled. Configure the database for operational data.");
  try {
    if (fs.existsSync(DATA_FILE)) {
      const stat = fs.statSync(DATA_FILE);
      if (
        globalForStore.__nivaranaStore &&
        globalForStore.__nivaranaStoreMtime === stat.mtimeMs
      ) {
        return globalForStore.__nivaranaStore;
      }
      const raw = fs.readFileSync(DATA_FILE, "utf-8");
      const parsed = JSON.parse(raw) as NivaraStore;
      globalForStore.__nivaranaStore = parsed;
      globalForStore.__nivaranaStoreMtime = stat.mtimeMs;
      return parsed;
    }
  } catch {
    // Fallback to in-memory or clean seed if file is unreadable
  }

  if (globalForStore.__nivaranaStore) return globalForStore.__nivaranaStore;

  const seeded = createInitialSeed();
  globalForStore.__nivaranaStore = seeded;
  persistStore(seeded);
  return seeded;
}

function persistStore(store: NivaraStore) {
  globalForStore.__nivaranaStore = store;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), "utf-8");
    globalForStore.__nivaranaStoreMtime = fs.statSync(DATA_FILE).mtimeMs;
  } catch {
    // Read-only filesystem (e.g. serverless production) safely keeps globalThis cache
  }
}

export async function getStore(): Promise<NivaraStore> {
  return isDemoMode() ? ensureStore() : getDatabaseStore();
}

export function mutateStore<T>(fn: (store: NivaraStore) => T): T {
  const store = ensureStore();
  const result = fn(store);
  persistStore(store);
  return result;
}

export function appendAuditLog(
  store: NivaraStore,
  actorName: string,
  actorRole: UserRole,
  action: string,
  entityType: string,
  entityRef: string,
  details?: Record<string, unknown>
) {
  const entry: AuditLog = {
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    actor_name: actorName,
    actor_role: actorRole,
    action,
    entity_type: entityType,
    entity_ref: entityRef,
    details,
    created_at: new Date().toISOString(),
  };
  store.audit_logs.unshift(entry);
  store.audit_logs = store.audit_logs.slice(0, 80);
}

// Public copy can remain illustrative when no database is configured.
function publicSeed(): NivaraStore {
  return isDemoMode() ? ensureStore() : createInitialSeed();
}

export async function getSettings(): Promise<HospitalSettings> {
  return isSupabaseServerConfigured() ? databaseSettings() : publicSeed().settings;
}
export async function getDepartments(includeUnpublished = false): Promise<Department[]> {
  const list = isSupabaseServerConfigured() ? await readRows<Department>("departments") : publicSeed().departments;
  return list.filter((d) => includeUnpublished || d.is_published).sort((a,b) => a.display_order-b.display_order);
}
export async function getDepartmentBySlug(slug: string): Promise<Department | undefined> {
  return (await getDepartments()).find((d) => d.slug === slug);
}
export async function getDoctors(includeInactive = false): Promise<Doctor[]> {
  const list = isSupabaseServerConfigured() ? await databaseDoctors() : publicSeed().doctors;
  return list.filter((d) => includeInactive || d.is_active);
}
export async function getDoctorBySlug(slug: string): Promise<Doctor | undefined> {
  return (await getDoctors()).find((d) => d.slug === slug);
}
export function getServices(): ServiceFacility[] { return publicSeed().services; }
export async function getPackages(includeInactive = false): Promise<HealthPackage[]> {
  const list = isSupabaseServerConfigured() ? await readRows<HealthPackage>("health_packages") : publicSeed().packages;
  return list.filter((p) => includeInactive || p.is_active);
}
export async function getPackageBySlug(slug: string): Promise<HealthPackage | undefined> {
  return (await getPackages()).find((p) => p.slug === slug);
}
export async function getPublishedTestimonials(): Promise<FeedbackItem[]> {
  const list = isSupabaseServerConfigured() ? await readRows<FeedbackItem>("feedback") : publicSeed().feedback;
  return list.filter((f) => f.status === "published");
}
export async function getAvailableSlots(doctorId: string, dateStr: string): Promise<{time:string;available:boolean}[]> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return [];
  if (!isDemoMode()) return callDatabase("available_slots", {p_doctor_id:doctorId,p_date:dateStr});
  const store = ensureStore();
  const doctor = store.doctors.find((d) => d.id === doctorId && d.is_active);
  const targetDate = new Date(`${dateStr}T00:00:00`);
  const today = new Date(); today.setHours(0,0,0,0);
  if (!doctor || Number.isNaN(targetDate.getTime()) || targetDate < today) return [];
  const schedule = doctor.schedules.find((s) => s.day_of_week === targetDate.getDay());
  if (!schedule) return [];
  const taken = new Set(store.appointments.filter((a) => a.doctor_id===doctorId && a.appointment_date===dateStr &&
    ["pending","confirmed","completed"].includes(a.status)).map((a) => a.slot_time));
  return generateTimeSlots(schedule.start_time,schedule.end_time,schedule.slot_duration_minutes)
    .map((time) => ({time,available:!taken.has(time)}));
}

// -------- Mutations --------

export async function createAppointmentRecord(input: {
  department_id: string;
  doctor_id: string;
  appointment_date: string;
  slot_time: string;
  patient_id?: string;
  patient_name: string;
  patient_email: string;
  patient_phone: string;
  reason?: string;
  payment_method: "online" | "pay_at_hospital";
  payment_status?: "pending" | "paid" | "pay_at_hospital";
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
}): Promise<{ appointment?: Appointment; payment?: PaymentRecord; error?: string }> {
  if (!isDemoMode()) {
    const [doctors, departments] = await Promise.all([getDoctors(), getDepartments()]);
    const appointment = await callDatabase<Appointment>("book_appointment_atomic", {
      p_reference: "", p_patient_id: input.patient_id ?? null, p_patient_name:input.patient_name,
      p_patient_email:input.patient_email,p_patient_phone:input.patient_phone,p_doctor_id:input.doctor_id,
      p_department_id:input.department_id,p_appointment_date:input.appointment_date,p_slot_time:input.slot_time,
      p_reason:input.reason ?? "",p_payment_method:input.payment_method,
    });
    return {appointment:{...appointment,slot_time:appointment.slot_time.slice(0,5),
      doctor_name:doctors.find((d) => d.id===appointment.doctor_id)?.full_name ?? "Doctor",
      department_name:departments.find((d) => d.id===appointment.department_id)?.name ?? "Department"}};
  }
  return mutateStore((store) => {
    const doctor = store.doctors.find((d) => d.id === input.doctor_id && d.is_active);
    if (!doctor) return { error: "Selected doctor is not currently accepting appointments." };

    const department = store.departments.find((d) => d.id === input.department_id);
    if (!department) return { error: "Selected department was not found." };

    const conflict = store.appointments.find(
      (a) =>
        a.doctor_id === input.doctor_id &&
        a.appointment_date === input.appointment_date &&
        a.slot_time === input.slot_time &&
        ["pending", "confirmed", "completed"].includes(a.status)
    );
    if (conflict) {
      return { error: "That time slot was just reserved. Please pick another available slot." };
    }

    // Ensure patient record exists
    let patient = input.patient_id ? store.patients.find((p) => p.id === input.patient_id) : undefined;
    if (input.patient_id && !patient) return { error: "Patient record not found." };
    if (!patient) {
      const patId = `pat-${crypto.randomUUID().slice(0, 8)}`;
      patient = {
        id: patId,
          profile_id: null,
        patient_code: `NVR-P${1100 + store.patients.length + 1}`,
        full_name: input.patient_name,
        email: input.patient_email,
        phone: input.patient_phone,
        date_of_birth: "",
        gender: "Prefer not to say",
        blood_group: "Not set",
        address: "",
        emergency_contact_name: "",
        emergency_contact_phone: "",
        is_active: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      store.patients.unshift(patient);
    }

    const now = new Date().toISOString();
    const refNumber = 24100 + store.appointments.length + Math.floor(Math.random() * 80);
    const reference = `NVR-${refNumber}`;
    const paymentStatus =
      input.payment_status ??
      (input.payment_method === "pay_at_hospital" ? "pay_at_hospital" : "paid");
    const status: AppointmentStatus =
      paymentStatus === "pending" ? "pending" : "confirmed";

    const appointment: Appointment = {
      id: `apt-${crypto.randomUUID().slice(0, 8)}`,
      reference,
      patient_id: patient.id,
      patient_name: input.patient_name,
      patient_email: input.patient_email,
      patient_phone: input.patient_phone,
      doctor_id: doctor.id,
      doctor_name: doctor.full_name,
      department_id: department.id,
      department_name: department.name,
      appointment_date: input.appointment_date,
      slot_time: input.slot_time,
      reason: input.reason?.trim() || undefined,
      consultation_fee: doctor.consultation_fee,
      payment_method: input.payment_method,
      payment_status: paymentStatus,
      status,
      status_history: [
        {
          status,
          timestamp: now,
          note:
            input.payment_method === "online"
              ? "Online consultation booking verified"
              : "Booked with Pay at Hospital option",
        },
      ],
      created_at: now,
      updated_at: now,
    };

    store.appointments.unshift(appointment);

    const payment: PaymentRecord = {
      id: `pay-${crypto.randomUUID().slice(0, 8)}`,
      transaction_ref: `TXN-NVR-${Math.floor(1000 + Math.random() * 9000)}`,
      patient_id: patient.id,
      patient_name: patient.full_name,
      reference_type: "appointment",
      reference_id: appointment.id,
      reference_code: reference,
      description: `${department.name} · ${doctor.full_name}`,
      amount: doctor.consultation_fee,
      currency: "INR",
      payment_method: input.payment_method,
      gateway: input.payment_method === "online" ? "razorpay" : "hospital_desk",
      razorpay_order_id: input.razorpay_order_id,
      razorpay_payment_id: input.razorpay_payment_id,
      status: paymentStatus,
      refund_status: "none",
      paid_at: paymentStatus === "paid" ? now : undefined,
      created_at: now,
    };
    store.payments.unshift(payment);

    appendAuditLog(store, input.patient_name, "patient", `Booked appointment ${appointment.reference}`, "appointments", reference);

    return { appointment, payment };
  });
}

export async function createPackageBookingRecord(input: {
  package_id: string;
  preferred_date: string;
  patient_id?: string;
  patient_name: string;
  patient_email: string;
  patient_phone: string;
}): Promise<{ booking?: PackageBooking; error?: string }> {
  if (!isDemoMode()) {
    const pkg = (await getPackages()).find((p) => p.id===input.package_id);
    if (!pkg || !input.patient_id) return {error:"Sign in and select an available package"};
    const booking = await insertRow<PackageBooking>("package_bookings", {
      booking_ref:`NVR-PKG-${crypto.randomUUID()}`,patient_id:input.patient_id,
      patient_name:input.patient_name,patient_email:input.patient_email,patient_phone:input.patient_phone,
      package_id:pkg.id,preferred_date:input.preferred_date,amount:pkg.offer_price,
      payment_status:"pending",status:"pending",
    });
    return {booking};
  }
  return mutateStore((store) => {
    const pkg = store.packages.find((p) => p.id === input.package_id && p.is_active);
    if (!pkg) return { error: "Health package is unavailable." };
    const now = new Date().toISOString();
    const booking: PackageBooking = {
      id: `pb-${crypto.randomUUID().slice(0, 8)}`,
      booking_ref: `NVR-PKG-${Math.floor(200 + Math.random() * 799)}`,
      patient_id: input.patient_id || "pat-1",
      patient_name: input.patient_name,
      patient_email: input.patient_email,
      patient_phone: input.patient_phone,
      package_id: pkg.id,
      package_name: pkg.name,
      preferred_date: input.preferred_date,
      amount: pkg.offer_price,
      payment_status: "paid",
      status: "confirmed",
      created_at: now,
    };
    store.package_bookings.unshift(booking);
    store.payments.unshift({
      id: `pay-${crypto.randomUUID().slice(0, 8)}`,
      transaction_ref: `TXN-NVR-${Math.floor(1000 + Math.random() * 9000)}`,
      patient_id: booking.patient_id,
      patient_name: booking.patient_name,
      reference_type: "package",
      reference_id: booking.id,
      reference_code: booking.booking_ref,
      description: pkg.name,
      amount: pkg.offer_price,
      currency: "INR",
      payment_method: "online",
      gateway: "razorpay",
      status: "paid",
      refund_status: "none",
      paid_at: now,
      created_at: now,
    });
    return { booking };
  });
}

export async function createDoctorRecord(
  data: Omit<Doctor, "id" | "slug" | "schedules" | "created_at" | "updated_at">,
  actorName: string,
  actorRole: UserRole
): Promise<Doctor> {
  if (!isDemoMode()) {
    const doctor = await callDatabase<Doctor>("create_doctor_with_schedule", {p_doctor:{...data,slug:slugify(data.full_name)}});
    return (await databaseDoctors()).find((d) => d.id === doctor.id) ?? {...doctor,schedules:[]};
  }
  return mutateStore((store) => {
    const now = new Date().toISOString();
    const dept = store.departments.find((d) => d.id === data.department_id);
    const doctor: Doctor = {
      ...data,
      id: `doc-${crypto.randomUUID().slice(0, 8)}`,
      slug: slugify(data.full_name),
      department_name: dept?.name,
      image_url: data.image_url || "/images/doctor-ananya.jpg",
      schedules: [1, 2, 3, 4, 5, 6].map((day_of_week) => ({
        day_of_week,
        start_time: "09:30",
        end_time: day_of_week === 6 ? "13:30" : "17:00",
        slot_duration_minutes: 30,
      })),
      created_at: now,
      updated_at: now,
    };
    store.doctors.unshift(doctor);
    store.settings.stats.doctors = store.doctors.filter((d) => d.is_active).length;
    appendAuditLog(store, actorName, actorRole, `Added doctor ${doctor.full_name}`, "doctors", doctor.slug);
    return doctor;
  });
}

export async function addContactMessage(input: Omit<ContactMessage, "id" | "status" | "created_at">): Promise<ContactMessage> {
  if (!isDemoMode()) {
    const msg = {...input,id:crypto.randomUUID(),status:"new" as const,created_at:new Date().toISOString()};
    const db = await database();
    const {error} = await db.from("contact_messages").insert(msg);
    if (error) throw new Error("Unable to save enquiry");
    return msg;
  }
  return mutateStore((store) => {
    const msg: ContactMessage = {
      ...input,
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      status: "new",
      created_at: new Date().toISOString(),
    };
    store.contact_messages.unshift(msg);
    return msg;
  });
}

export async function addMedicalReportRecord(
  input: Omit<MedicalReport, "id" | "report_code" | "created_at" | "updated_at">,
  actorName: string,
  actorRole: UserRole
): Promise<MedicalReport> {
  if (!isDemoMode()) {
    const {patient_name,appointment_reference,file_url,...values} = input;
    void patient_name; void appointment_reference; void file_url;
    const report = {...values,id:crypto.randomUUID(),report_code:`RPT-${crypto.randomUUID()}`,is_demo_sample:false,
      created_at:new Date().toISOString(),updated_at:new Date().toISOString()};
    const db = await database();
    const {error} = await db.from("medical_reports").insert(report);
    if (error) throw new Error("Unable to save report");
    return {...report,patient_name:input.patient_name};
  }
  return mutateStore((store) => {
    const now = new Date().toISOString();
    const report: MedicalReport = {
      ...input,
      id: `rep-${crypto.randomUUID().slice(0, 8)}`,
      report_code: `RPT-2026-${Math.floor(925 + Math.random() * 70)}`,
      created_at: now,
      updated_at: now,
    };
    store.medical_reports.unshift(report);
    appendAuditLog(store, actorName, actorRole, `Uploaded report ${report.title}`, "medical_reports", report.report_code);
    return report;
  });
}
