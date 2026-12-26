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
  Patient,
  PaymentRecord,
  ServiceFacility,
  UserRole,
} from "@/types";
import { createInitialSeed } from "@/backend/data/seed";
import { generateTimeSlots, slugify } from "@/lib/utils";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "nivara-demo.json");

const globalForStore = globalThis as unknown as {
  __nivaranaStore?: NivaraStore;
  __nivaranaStoreMtime?: number;
};

function ensureStore(): NivaraStore {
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

export function getStore(): NivaraStore {
  return ensureStore();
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
  entityRef: string
) {
  const entry: AuditLog = {
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    actor_name: actorName,
    actor_role: actorRole,
    action,
    entity_type: entityType,
    entity_ref: entityRef,
    created_at: new Date().toISOString(),
  };
  store.audit_logs.unshift(entry);
  store.audit_logs = store.audit_logs.slice(0, 80);
}

// -------- Public Read Helpers --------

export function getSettings(): HospitalSettings {
  return getStore().settings;
}

export function getDepartments(includeUnpublished = false): Department[] {
  const list = getStore().departments;
  return (includeUnpublished ? list : list.filter((d) => d.is_published))
    .slice()
    .sort((a, b) => a.display_order - b.display_order);
}

export function getDepartmentBySlug(slug: string): Department | undefined {
  return getStore().departments.find((d) => d.slug === slug);
}

export function getDoctors(includeInactive = false): Doctor[] {
  const store = getStore();
  return (includeInactive ? store.doctors : store.doctors.filter((d) => d.is_active)).map((doc) => ({
    ...doc,
    department_name: store.departments.find((dep) => dep.id === doc.department_id)?.name ?? doc.department_name,
  }));
}

export function getDoctorBySlug(slug: string): Doctor | undefined {
  const store = getStore();
  const doc = store.doctors.find((d) => d.slug === slug);
  if (!doc) return undefined;
  return {
    ...doc,
    department_name: store.departments.find((dep) => dep.id === doc.department_id)?.name ?? doc.department_name,
  };
}

export function getServices(): ServiceFacility[] {
  return getStore().services;
}

export function getPackages(includeInactive = false): HealthPackage[] {
  const list = getStore().packages;
  return includeInactive ? list : list.filter((p) => p.is_active);
}

export function getPackageBySlug(slug: string): HealthPackage | undefined {
  return getStore().packages.find((p) => p.slug === slug);
}

export function getPublishedTestimonials(): FeedbackItem[] {
  return getStore().feedback.filter((f) => f.status === "published");
}

// -------- Slot Availability Engine --------

export function getAvailableSlots(doctorId: string, dateStr: string): { time: string; available: boolean }[] {
  const store = getStore();
  const doctor = store.doctors.find((d) => d.id === doctorId && d.is_active);
  if (!doctor) return [];

  const targetDate = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(targetDate.getTime())) return [];

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (targetDate < today) return [];

  const dayOfWeek = targetDate.getDay();
  const schedule = doctor.schedules.find((s) => s.day_of_week === dayOfWeek);
  if (!schedule) return [];

  const allSlots = generateTimeSlots(schedule.start_time, schedule.end_time, schedule.slot_duration_minutes);
  const taken = new Set(
    store.appointments
      .filter(
        (a) =>
          a.doctor_id === doctorId &&
          a.appointment_date === dateStr &&
          ["pending", "confirmed", "completed"].includes(a.status)
      )
      .map((a) => a.slot_time)
  );

  return allSlots.map((time) => ({
    time,
    available: !taken.has(time),
  }));
}

// -------- Mutations --------

export function createAppointmentRecord(input: {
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
}): { appointment?: Appointment; payment?: PaymentRecord; error?: string } {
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
    let patient = store.patients.find(
      (p) => p.id === input.patient_id || p.email.toLowerCase() === input.patient_email.toLowerCase()
    );
    if (!patient) {
      const patId = `pat-${crypto.randomUUID().slice(0, 8)}`;
      patient = {
        id: patId,
        profile_id: input.patient_id || `prof-${crypto.randomUUID().slice(0, 6)}`,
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

export function createPackageBookingRecord(input: {
  package_id: string;
  preferred_date: string;
  patient_id?: string;
  patient_name: string;
  patient_email: string;
  patient_phone: string;
}): { booking?: PackageBooking; error?: string } {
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

export function createDoctorRecord(
  data: Omit<Doctor, "id" | "slug" | "schedules" | "created_at" | "updated_at">,
  actorName: string,
  actorRole: UserRole
): Doctor {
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

export function addContactMessage(input: Omit<ContactMessage, "id" | "status" | "created_at">): ContactMessage {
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

export function addMedicalReportRecord(
  input: Omit<MedicalReport, "id" | "report_code" | "created_at" | "updated_at">,
  actorName: string,
  actorRole: UserRole
): MedicalReport {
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
