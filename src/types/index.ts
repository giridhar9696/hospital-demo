export type UserRole =
  | "pharmacist"
  | "nurse"
  | "billing_staff"
  | "lab_technician"
  | "super_admin"
  | "hospital_admin"
  | "receptionist"
  | "doctor"
  | "patient";

export type AppointmentStatus =
  | "pending"
  | "confirmed"
  | "completed"
  | "cancelled"
  | "rejected"
  | "no_show";

export type PaymentStatus =
  | "pending"
  | "paid"
  | "failed"
  | "refunded"
  | "pay_at_hospital";

export type PaymentMethod = "online" | "pay_at_hospital";

export type ReportCategory =
  | "Blood Test"
  | "X-ray"
  | "MRI"
  | "CT Scan"
  | "Ultrasound"
  | "General Diagnostic Report";

export interface Profile {
  can_verify_lab?: boolean;
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: UserRole;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
}

export interface Patient {
  reception_registration_key?: string;
  id: string;
  profile_id: string | null;
  patient_code: string;
  full_name: string;
  email: string;
  phone: string;
  date_of_birth: string;
  gender: "Female" | "Male" | "Other" | "Prefer not to say";
  blood_group: string;
  address: string;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Department {
  id: string;
  slug: string;
  name: string;
  category: "Cardiac & Neuro" | "Surgical" | "Family & Care" | "Diagnostics & Acute";
  short_description: string;
  description: string;
  image_url: string;
  icon_name: string;
  treatments: string[];
  conditions: string[];
  facilities: string[];
  faqs: { question: string; answer: string }[];
  floor_wing: string;
  is_published: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface DoctorSchedule {
  day_of_week: number; // 0 = Sun ... 6 = Sat
  start_time: string; // "09:00"
  end_time: string; // "17:00"
  slot_duration_minutes: number;
}

export interface Doctor {
  id: string;
  profile_id?: string;
  slug: string;
  full_name: string;
  designation: string;
  qualification: string;
  specialization: string;
  department_id: string;
  department_name?: string;
  experience_years: number;
  registration_number: string;
  languages: string[];
  biography: string;
  consultation_fee: number;
  image_url: string;
  availability_label: string;
  schedules: DoctorSchedule[];
  is_featured: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ServiceFacility {
  id: string;
  slug: string;
  name: string;
  kind: "service" | "facility";
  short_description: string;
  description: string;
  image_url: string;
  highlights: string[];
  operating_hours: string;
  location_label: string;
  is_featured: boolean;
}

export interface HealthPackage {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  category: string;
  included_tests: string[];
  exclusions: string[];
  preparation_instructions: string[];
  duration_hours: string;
  original_price: number;
  offer_price: number;
  discount_percentage: number;
  is_active: boolean;
  is_featured: boolean;
  created_at: string;
  updated_at: string;
}

export interface Appointment {
  booking_source?: "online" | "walk_in";
  id: string;
  reference: string;
  patient_id: string;
  patient_name: string;
  patient_email: string;
  patient_phone: string;
  doctor_id: string;
  doctor_name: string;
  department_id: string;
  department_name: string;
  appointment_date: string; // YYYY-MM-DD
  slot_time: string; // "10:00"
  reason?: string;
  consultation_fee: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  status: AppointmentStatus;
  status_history: { status: AppointmentStatus; timestamp: string; note?: string }[];
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface MedicalReport {
  id: string;
  report_code: string;
  patient_id: string;
  patient_name: string;
  appointment_id?: string;
  appointment_reference?: string;
  title: string;
  category: ReportCategory;
  doctor_name: string;
  report_date: string;
  summary: string;
  findings: { parameter: string; result: string; unit: string; reference: string; flag?: "normal" | "high" | "low" }[];
  file_url?: string;
  is_demo_sample: boolean;
  created_at: string;
  updated_at: string;
}

export interface PaymentRecord {
  id: string;
  transaction_ref: string;
  patient_id: string;
  patient_name: string;
  reference_type: "appointment" | "package";
  reference_id: string;
  reference_code: string;
  description: string;
  amount: number;
  currency: "INR";
  payment_method: PaymentMethod;
  gateway: "razorpay" | "hospital_desk";
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  status: PaymentStatus;
  refund_status: "none" | "requested" | "processed";
  paid_at?: string;
  created_at: string;
}

export interface PackageBooking {
  id: string;
  booking_ref: string;
  patient_id: string;
  patient_name: string;
  patient_email: string;
  patient_phone: string;
  package_id: string;
  package_name: string;
  preferred_date: string;
  amount: number;
  payment_status: PaymentStatus;
  status: "pending" | "confirmed" | "completed" | "cancelled";
  created_at: string;
}

export interface FeedbackItem {
  id: string;
  patient_id?: string;
  appointment_id?: string;
  display_name: string;
  department_name?: string;
  doctor_name?: string;
  overall_rating: number;
  service_rating: number;
  comment: string;
  status: "pending" | "published" | "hidden";
  is_verified_patient: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: "new" | "reviewed" | "resolved";
  created_at: string;
}

export interface HospitalSettings {
  hospital_name: string;
  tagline: string;
  address: string;
  city_state: string;
  phone_primary: string;
  phone_emergency: string;
  email: string;
  opd_hours: string;
  emergency_hours: string;
  visiting_hours: string;
  hero_headline: string;
  hero_subheadline: string;
  about_intro: string;
  vision: string;
  mission: string;
  philosophy: string;
  stats: {
    doctors: number;
    departments: number;
    patients_served: string;
    years_experience: number;
  };
  updated_at: string;
}

export interface AuditLog {
  details?: Record<string, unknown>;
  id: string;
  actor_name: string;
  actor_role: UserRole;
  action: string;
  entity_type: string;
  entity_ref: string;
  created_at: string;
}

export interface SessionUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  patient_id?: string;
  mode: "demo" | "supabase";
}

export interface NivaraStore {
  inpatient_beds?: import("./inpatient").HospitalBed[];
  inpatient_episodes?: import("./inpatient").InpatientEpisode[];
  inpatient_care?: import("./inpatient").CareRecord[];
  inpatient_money?: import("./inpatient").InpatientMoney[];
  inpatient_requests?: {id:string;actor_id:string;payload:string;result:{id:string}}[];
  medicines?: import("./pharmacy").Medicine[];
  prescriptions?: import("./pharmacy").Prescription[];
  medicine_batches?: import("./pharmacy").MedicineBatch[];
  stock_entries?: import("./pharmacy").StockEntry[];
  pharmacy_requests?: {id:string;actor_id:string;payload:string;result:{id:string}}[];
  lab_catalogue?: import("./laboratory").LabTest[];
  lab_orders?: import("./laboratory").LabOrder[];
  lab_requests?: {id:string;actor_id:string;payload:string;result:{id:string}}[];
  billing_collections?: import("./billing").BillingEntry[];
  billing_charge_ids?: Record<string, string>;
  billing_refunds?: import("./billing").BillingRefund[];
  billing_deferrals?: import("./billing").BillingDeferral[];
  billing_requests?: { id: string; signature: string; actor_id: string; result: { id: string; action: string } }[];
  clinical_notes?: import("./clinical").ClinicalNote[];
  clinical_amendments?: import("./clinical").ClinicalAmendment[];
  queue_events?: import("./queue").QueueEvent[];
  reception_visits?: import("./reception").ReceptionVisit[];
  profiles: Profile[];
  patients: Patient[];
  departments: Department[];
  doctors: Doctor[];
  services: ServiceFacility[];
  packages: HealthPackage[];
  appointments: Appointment[];
  package_bookings: PackageBooking[];
  medical_reports: MedicalReport[];
  payments: PaymentRecord[];
  feedback: FeedbackItem[];
  contact_messages: ContactMessage[];
  settings: HospitalSettings;
  audit_logs: AuditLog[];
}
