import { z } from "zod";

const id = z.string().regex(/^[a-zA-Z0-9-]{1,80}$/, "Invalid record ID");
const requestId = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid save request");
function validDate(value: string): boolean {
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
export const receptionDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(validDate, "Enter a valid date");
export const receptionDaySchema = z.object({ date: receptionDate, doctor_id: id.optional() });
export const receptionRegistrationSchema = z.object({
  request_id: requestId,
  full_name: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(20).refine((v) => /^\+?[\d\s()-]+$/.test(v) && v.replace(/\D/g, "").length >= 10 && v.replace(/\D/g, "").length <= 15, "Enter a valid phone number"),
  email: z.string().trim().max(254).refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "Enter a valid email or leave it empty"),
  date_of_birth: z.string().refine((v) => !v || (validDate(v) && v <= new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())), "Enter a valid date of birth"),
  gender: z.enum(["Female", "Male", "Other", "Prefer not to say"]),
  address: z.string().trim().max(300),
  emergency_contact_name: z.string().trim().max(100),
  emergency_contact_phone: z.string().trim().max(20),
});
export const receptionWalkInSchema = z.object({
  kind: z.enum(["walk_in"]), request_id: requestId, patient_id: id, doctor_id: id,
  date: receptionDate, slot_time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  identity_confirmed: z.boolean().refine((v) => v, "Confirm patient identity before saving"),
});
export const receptionOnlineSchema = z.object({
  kind: z.enum(["online"]), appointment_id: id, patient_id: id,
  identity_confirmed: z.boolean().refine((v) => v, "Confirm patient identity before saving"),
  link_reason: z.string().trim().max(300),
});
