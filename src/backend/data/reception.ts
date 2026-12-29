import crypto from "node:crypto";
import type { z } from "zod";
import type { Patient, SessionUser } from "@/types";
import type { ReceptionPatient, ReceptionDay, ReceptionVisit } from "@/types/reception";
import type { receptionRegistrationSchema, receptionWalkInSchema, receptionOnlineSchema } from "@/backend/validations/reception";
import { isDemoMode } from "./mode";
import { callDatabase, DatabaseOperationError } from "./database";
import { getStore, mutateStore, createAppointmentRecord, getAvailableSlots, appendAuditLog } from "./store";

export function receptionPatient(p: Patient): ReceptionPatient {
  return { id:p.id,patient_code:p.patient_code,full_name:p.full_name,phone:p.phone,email:p.email || null,
    date_of_birth:p.date_of_birth || null,gender:p.gender,is_active:p.is_active,profile_linked:Boolean(p.profile_id) };
}

export async function searchReceptionPatients(query: string): Promise<ReceptionPatient[]> {
  if (!isDemoMode()) return callDatabase("reception_search_patients", {p_query:query});
  const q=query.toLowerCase(); const digits=query.replace(/\D/g, "");
  return (await getStore()).patients.filter((p) => p.full_name.toLowerCase().includes(q) ||
    p.patient_code.toLowerCase().includes(q) || (digits.length>=3 && p.phone.replace(/\D/g, "").includes(digits)))
    .sort((a,b) => a.full_name.localeCompare(b.full_name)).slice(0,50).map(receptionPatient);
}

export async function registerReceptionPatient(input: z.infer<typeof receptionRegistrationSchema>, actor: SessionUser): Promise<ReceptionPatient> {
  const {request_id,...details}=input;
  if (!isDemoMode()) return receptionPatient(await callDatabase<Patient>("reception_register_patient", {p_request_id:request_id,p_details:details}));
  return mutateStore((store) => {
    const existing=store.patients.find((p) => p.reception_registration_key===request_id);
    if (existing) {
      for (const field of Object.keys(details) as (keyof typeof details)[]) {
        if ((existing[field] || "") !== details[field]) throw new DatabaseOperationError("22023");
      }
      return receptionPatient(existing);
    }
    const patient:Patient={...details,id:`pat-${crypto.randomUUID()}`,patient_code:`NVR-P${crypto.randomUUID().slice(0,8).toUpperCase()}`,
      profile_id:null,blood_group:"",is_active:true,reception_registration_key:request_id,
      created_at:new Date().toISOString(),updated_at:new Date().toISOString()};
    store.patients.unshift(patient);
    appendAuditLog(store,actor.full_name,actor.role,"REGISTER_PATIENT","patients",patient.id);
    return receptionPatient(patient);
  });
}

export async function getReceptionDay(date:string, doctorId?:string): Promise<ReceptionDay> {
  if (!isDemoMode()) return callDatabase("reception_day",{p_date:date,p_doctor_id:doctorId || null});
  const store=await getStore();
  const appointments=store.appointments.filter((a) => a.appointment_date===date && (!doctorId || a.doctor_id===doctorId))
    .map((a) => {
      const p=store.patients.find((p) => p.id===a.patient_id);
      const v=store.reception_visits?.find((v) => v.appointment_id===a.id);
      return {...a,patient_code:p?.patient_code || "",email:p?.email || null,date_of_birth:p?.date_of_birth || null,
        gender:p?.gender || null,is_active:p?.is_active ?? false,profile_linked:Boolean(p?.profile_id),
        booking_source:a.booking_source || "online" as const,visit_id:v?.id || null,visit_status:v?.status || null,arrived_at:v?.arrived_at || null};
    }).sort((a,b) => a.slot_time.localeCompare(b.slot_time));
  const visits=(store.reception_visits || []).filter((v) => appointments.some((a) => a.id===v.appointment_id)).map((v) => {
    const a=appointments.find((a) => a.id===v.appointment_id)!;
    return {...v,patient_code:a.patient_code,patient_name:a.patient_name,doctor_name:a.doctor_name,reference:a.reference,slot_time:a.slot_time};
  });
  return {appointments,visits};
}

export async function bookReceptionWalkIn(input:z.infer<typeof receptionWalkInSchema>, actor:SessionUser):Promise<ReceptionVisit> {
  if (!isDemoMode()) return callDatabase("reception_book_visit",{p_request_id:input.request_id,p_patient_id:input.patient_id,
    p_doctor_id:input.doctor_id,p_date:input.date,p_time:input.slot_time,p_confirmed:input.identity_confirmed});
  const store=await getStore();
  const saved=store.reception_visits?.find((v) => v.reception_request_key===input.request_id);
  if (saved) {
    const a=store.appointments.find((a) => a.id===saved.appointment_id);
    if (saved.patient_id!==input.patient_id || saved.doctor_id!==input.doctor_id || a?.appointment_date!==input.date || a?.slot_time!==input.slot_time)
      throw new DatabaseOperationError("22023");
    return saved;
  }
  const patient=store.patients.find((p) => p.id===input.patient_id && p.is_active);
  const doctor=store.doctors.find((d) => d.id===input.doctor_id && d.is_active);
  if (!patient || !doctor) throw new DatabaseOperationError("22023");
  if (!(await getAvailableSlots(doctor.id,input.date)).some((s) => s.time===input.slot_time && s.available)) throw new DatabaseOperationError("P0001");
  const result=await createAppointmentRecord({patient_id:patient.id,patient_name:patient.full_name,patient_phone:patient.phone,patient_email:patient.email,
    doctor_id:doctor.id,department_id:doctor.department_id,appointment_date:input.date,slot_time:input.slot_time,payment_method:"pay_at_hospital"});
  if (!result.appointment) throw new DatabaseOperationError("P0001");
  const appointmentId=result.appointment.id;
  return mutateStore((store) => {
    store.appointments.find((a) => a.id===appointmentId)!.booking_source="walk_in";
    const visit:ReceptionVisit={id:`visit-${crypto.randomUUID()}`,patient_id:patient.id,doctor_id:doctor.id,appointment_id:appointmentId,
      status:"registered",arrived_at:null,created_at:new Date().toISOString(),reception_request_key:input.request_id};
    (store.reception_visits ??= []).push(visit);
    appendAuditLog(store,actor.full_name,actor.role,"CREATE_VISIT","visits",visit.id);
    return visit;
  });
}

export async function openReceptionBooking(input:z.infer<typeof receptionOnlineSchema>, actor:SessionUser):Promise<ReceptionVisit> {
  if (!isDemoMode()) return callDatabase("reception_open_booking",{p_appointment_id:input.appointment_id,p_patient_id:input.patient_id,
    p_confirmed:input.identity_confirmed,p_link_reason:input.link_reason});
  return mutateStore((store) => {
    const a=store.appointments.find((a) => a.id===input.appointment_id);
    if (!a) throw new DatabaseOperationError("22023");
    const saved=store.reception_visits?.find((v) => v.appointment_id===a.id);
    if (saved) {
      if (saved.patient_id!==input.patient_id) throw new DatabaseOperationError("22023");
      return saved;
    }
    if (!["pending","confirmed"].includes(a.status)) throw new DatabaseOperationError("P0001");
    const original=store.patients.find((p) => p.id===a.patient_id);
    const patient=store.patients.find((p) => p.id===input.patient_id && p.is_active);
    if (!patient) throw new DatabaseOperationError("22023");
    if (patient.id!==a.patient_id) {
      if (!original || original.profile_id || input.link_reason.length<5) throw new DatabaseOperationError("22023");
      appendAuditLog(store,actor.full_name,actor.role,"LINK_BOOKING","appointments",a.id,
        {previous_patient_id:original.id,patient_id:patient.id,reason:input.link_reason});
      a.patient_id=patient.id; a.patient_name=patient.full_name; a.patient_email=patient.email; a.patient_phone=patient.phone;
      for (const p of store.payments.filter((p) => p.reference_type==="appointment" && p.reference_id===a.id)) {
        p.patient_id=patient.id; p.patient_name=patient.full_name;
      }
    }
    const visit:ReceptionVisit={id:`visit-${crypto.randomUUID()}`,patient_id:patient.id,doctor_id:a.doctor_id,appointment_id:a.id,
      status:"registered",arrived_at:null,created_at:new Date().toISOString()};
    (store.reception_visits ??= []).push(visit);
    appendAuditLog(store,actor.full_name,actor.role,"CREATE_VISIT","visits",visit.id);
    return visit;
  });
}
