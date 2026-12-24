import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const registerSchema = z.object({
  full_name: z.string().min(2, "Full name is required").max(100),
  email: z.string().email("Enter a valid email address"),
  phone: z.string().min(10, "Enter a valid phone number").max(15),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const appointmentSchema = z.object({
  department_id: z.string().min(1, "Select a department"),
  doctor_id: z.string().min(1, "Select a doctor"),
  appointment_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid date")
    .refine((d) => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return new Date(`${d}T00:00:00`) >= today;
    }, "Cannot book a past date"),
  slot_time: z.string().min(4, "Select an available time slot"),
  patient_name: z.string().min(2, "Patient name is required").max(100),
  patient_phone: z.string().min(10, "Enter a valid phone number").max(16),
  patient_email: z.string().email("Enter a valid email address"),
  reason: z.string().max(400).optional(),
  payment_method: z.enum(["online", "pay_at_hospital"]),
});

export const contactSchema = z.object({
  name: z.string().min(2, "Name is required").max(100),
  email: z.string().email("Enter a valid email"),
  phone: z.string().min(8, "Enter a valid phone number").max(16),
  subject: z.string().min(2, "Subject is required").max(120),
  message: z.string().min(10, "Please share at least 10 characters").max(1500),
});

export const feedbackSchema = z.object({
  appointment_id: z.string().optional(),
  doctor_name: z.string().optional(),
  department_name: z.string().optional(),
  overall_rating: z.number().int().min(1).max(5),
  service_rating: z.number().int().min(1).max(5),
  comment: z.string().min(10, "Please write a brief review").max(1000),
});

export const profileUpdateSchema = z.object({
  full_name: z.string().min(2).max(100),
  phone: z.string().min(10).max(16),
  date_of_birth: z.string().optional(),
  gender: z.enum(["Female", "Male", "Other", "Prefer not to say"]).optional(),
  blood_group: z.string().max(10).optional(),
  address: z.string().max(300).optional(),
  emergency_contact_name: z.string().max(100).optional(),
  emergency_contact_phone: z.string().max(16).optional(),
});

export const doctorCreateSchema = z.object({
  full_name: z.string().min(3).max(100),
  designation: z.string().min(2).max(100),
  qualification: z.string().min(2).max(120),
  specialization: z.string().min(2).max(120),
  department_id: z.string().min(1),
  experience_years: z.number().int().min(0).max(65),
  registration_number: z.string().min(3).max(60),
  languages: z.array(z.string()).min(1),
  biography: z.string().min(20).max(1500),
  consultation_fee: z.number().int().min(100).max(50000),
  availability_label: z.string().min(3).max(100),
  image_url: z.string().min(1).optional(),
  is_featured: z.boolean().optional(),
  is_active: z.boolean().optional(),
});

export const packageCreateSchema = z.object({
  name: z.string().min(3).max(120),
  tagline: z.string().min(3).max(160),
  description: z.string().min(10).max(1000),
  category: z.string().min(2).max(60),
  included_tests: z.array(z.string()).min(1),
  exclusions: z.array(z.string()).default([]),
  preparation_instructions: z.array(z.string()).default([]),
  duration_hours: z.string().min(1).max(40),
  original_price: z.number().int().min(100),
  offer_price: z.number().int().min(100),
  is_active: z.boolean().default(true),
  is_featured: z.boolean().default(false),
});

export const settingsUpdateSchema = z.object({
  hospital_name: z.string().min(2).max(120),
  tagline: z.string().min(3).max(160),
  address: z.string().min(3).max(200),
  city_state: z.string().min(2).max(100),
  phone_primary: z.string().min(6).max(30),
  phone_emergency: z.string().min(6).max(30),
  email: z.string().email(),
  opd_hours: z.string().min(3).max(120),
  emergency_hours: z.string().min(3).max(120),
  visiting_hours: z.string().min(3).max(120),
  hero_headline: z.string().min(5).max(140),
  hero_subheadline: z.string().min(10).max(300),
  about_intro: z.string().min(10).max(1200),
  vision: z.string().min(10).max(600),
  mission: z.string().min(10).max(600),
  philosophy: z.string().min(10).max(600),
});
