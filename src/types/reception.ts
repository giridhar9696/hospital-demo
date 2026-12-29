export interface ReceptionPatient {
  id: string;
  patient_code: string;
  full_name: string;
  phone: string;
  email: string | null;
  date_of_birth: string | null;
  gender: string | null;
  is_active: boolean;
  profile_linked: boolean;
}

export interface ReceptionVisit {
  queue_version?: number;
  queue_at?: string | null;
  original_scheduled_at?: string | null;
  queue_skipped?: boolean;
  urgent?: boolean;
  id: string;
  patient_id: string;
  doctor_id: string;
  appointment_id: string | null;
  status: "registered" | "waiting" | "in_consultation" | "completed" | "cancelled";
  arrived_at: string | null;
  created_at: string;
  patient_code?: string;
  patient_name?: string;
  doctor_name?: string;
  reference?: string;
  slot_time?: string;
  reception_request_key?: string;
}

export interface ReceptionBooking {
  id: string;
  reference: string;
  patient_id: string;
  patient_name: string;
  patient_phone: string;
  patient_code: string;
  email: string | null;
  date_of_birth: string | null;
  gender: string | null;
  is_active: boolean;
  profile_linked: boolean;
  doctor_id: string;
  doctor_name: string;
  department_id: string;
  department_name: string;
  appointment_date: string;
  slot_time: string;
  status: string;
  payment_status: string;
  consultation_fee: number;
  booking_source: "online" | "walk_in";
  visit_id: string | null;
  visit_status: ReceptionVisit["status"] | null;
  arrived_at: string | null;
}

export interface ReceptionDay {
  appointments: ReceptionBooking[];
  visits: ReceptionVisit[];
}
