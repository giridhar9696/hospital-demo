-- =========================================================================
-- NIVARA HOSPITAL — Demo Seed Data (Fictional & Illustrative Only)
-- Run after supabase/migrations/001_initial_schema.sql
-- =========================================================================

insert into hospital_settings (
  hospital_name, tagline, address, city_state, phone_primary, phone_emergency,
  email, opd_hours, emergency_hours, visiting_hours, stats
) values (
  'Nivara Hospital',
  'Healthcare with Compassion. Excellence in Every Step.',
  'Indiranagar, 100 Feet Road',
  'Bengaluru, Karnataka',
  '+91 80 0199 4200',
  '+91 80 0199 4911',
  'care@nivarahospital.example',
  'Mon – Sat, 8:00 AM – 8:00 PM',
  '24 Hours, 7 Days a Week',
  'Daily, 11:00 AM – 1:00 PM & 5:00 PM – 7:00 PM',
  '{"doctors": 18, "departments": 12, "patients_served": "24,500+", "years_experience": 14}'::jsonb
) on conflict do nothing;

insert into departments (slug, name, category, short_description, description, image_url, icon_name, floor_wing, display_order) values
  ('cardiology', 'Cardiology', 'Cardiac & Neuro', 'Preventive heart screening, echocardiography, and cardiac care.', 'Senior cardiologists review every case collaboratively with internal medicine and critical care teams.', '/images/facility-ot.jpg', 'HeartPulse', 'East Wing · Level 3', 1),
  ('neurology', 'Neurology', 'Cardiac & Neuro', 'Comprehensive stroke care, headache clinics, and neuromuscular diagnostics.', 'Evaluates both acute neurological events and chronic movement, sleep, or headache conditions.', '/images/facility-mri.jpg', 'Brain', 'East Wing · Level 4', 2),
  ('orthopedics', 'Orthopedics', 'Surgical', 'Joint preservation, arthroscopy, spine care, and trauma reconstruction.', 'Prioritizes conservative rehabilitation before surgical intervention.', '/images/facility-ot.jpg', 'Bone', 'West Wing · Level 2', 3),
  ('pediatrics', 'Pediatrics', 'Family & Care', 'Well-baby immunization clinics, developmental tracking, and pediatric care.', 'A quiet sunlit pediatric zone separated from general waiting areas.', '/images/facility-suite.jpg', 'Baby', 'Garden Level · South', 4),
  ('gynecology', 'Gynecology', 'Family & Care', 'Women''s health, minimally invasive laparoscopy, and preventive screening.', 'Private, respectful consultation rooms staffed by senior female specialists.', '/images/facility-suite.jpg', 'Sparkles', 'South Wing · Level 3', 5),
  ('general-medicine', 'General Medicine', 'Family & Care', 'Primary adult consultations, diabetes, and thyroid management.', 'Anchor for coordinated adult healthcare and preventive checkups.', '/images/hero-atrium.jpg', 'Stethoscope', 'Main Atrium · Level 1', 6),
  ('dermatology', 'Dermatology', 'Family & Care', 'Clinical dermatology for skin, hair, and nail disorders.', 'Focused on accurate clinical diagnosis first.', '/images/facility-pharmacy.jpg', 'Sun', 'Main Atrium · Level 2', 7),
  ('ent', 'ENT', 'Surgical', 'Sinus endoscopy, audiology assessments, and voice care.', 'Equipped with HD nasal endoscopes and sound-treated audiology booths.', '/images/facility-mri.jpg', 'Ear', 'West Wing · Level 1', 8),
  ('general-surgery', 'General Surgery', 'Surgical', 'Laparoscopic abdominal procedures, hernia repair, and day-care surgery.', 'Minimally invasive techniques for faster recovery.', '/images/facility-ot.jpg', 'Scissors', 'East Wing · Level 2', 9),
  ('obstetrics', 'Obstetrics', 'Family & Care', 'Antenatal guidance, private birthing suites, and postnatal support.', 'Combines residential warmth with immediate neonatal backup.', '/images/facility-suite.jpg', 'HeartHandshake', 'South Wing · Level 4', 10),
  ('emergency-medicine', 'Emergency Medicine', 'Diagnostics & Acute', 'Round-the-clock triage, trauma stabilization, and ambulance dispatch.', 'Continuous readiness with direct lift access to CT, MRI, ICU, and OT.', '/images/facility-icu.jpg', 'Ambulance', 'Ground Floor · North Gate', 11),
  ('physiotherapy', 'Physiotherapy', 'Diagnostics & Acute', 'Post-surgical rehabilitation, spine ergonomics, and mobility conditioning.', 'Measurable weekly recovery plans guided by licensed therapists.', '/images/facility-lab.jpg', 'Activity', 'West Wing · Garden Level', 12)
on conflict (slug) do nothing;

insert into health_packages (slug, name, tagline, description, category, original_price, offer_price, duration_hours, is_featured, included_tests) values
  ('preventive-health-checkup', 'Preventive Health Checkup', 'Annual baseline screening for working adults', 'Focused morning assessment evaluating metabolic, cardiac, liver, kidney, and blood health.', 'Preventive', 4500, 2999, '2.5 Hours', true, '["CBC","Fasting Glucose & HbA1c","Lipid Profile","LFT","KFT","TSH","ECG","Physician Review"]'::jsonb),
  ('full-body-health-checkup', 'Executive Full Body Checkup', 'Head-to-toe diagnostic & imaging evaluation', 'Comprehensive blood biomarkers paired with imaging and senior physician consultation.', 'Comprehensive', 9800, 6499, '4.5 Hours', true, '["CBC & ESR","HbA1c","Lipid, LFT & KFT","Full Thyroid","Vitamin D3 & B12","Chest X-Ray","Abdomen Ultrasound","2D Echo & ECG"]'::jsonb),
  ('cardiac-health-package', 'Cardiac Health Package', 'Structured heart risk & endurance assessment', 'Designed for adults with family cardiac history or high-stress roles.', 'Cardiac', 7500, 4999, '3.5 Hours', true, '["Lipid & ApoB","hs-CRP","HbA1c","ECG","2D Echo","TMT Stress Test","Cardiologist Consultation"]'::jsonb),
  ('womens-health-package', 'Women''s Wellness Package', 'Hormonal, metabolic & gynecologic screening', 'Private morning consultation with preventive gynecologist review.', 'Women''s Health', 6800, 4499, '3 Hours', true, '["CBC & Iron","Vitamin D3 & Calcium","Thyroid Panel","Pelvic Ultrasound","Pap Smear","Gynecologist Review"]'::jsonb),
  ('senior-citizen-health-package', 'Senior Citizen Health Package', 'Thoughtful care screening for ages 60+', 'Wheelchair-accessible half-day screening focusing on cardiac, bone, and renal health.', 'Senior Care', 8200, 5299, '4 Hours', true, '["CBC","Renal & Liver","HbA1c & Lipid","B12, D3 & Calcium","Chest X-Ray","2D Echo","Senior Physician Review"]'::jsonb),
  ('child-health-package', 'Child Health & Growth Check', 'Preventive screening for ages 3 – 15', 'Gentle baseline wellness check assessing nutrition and milestones.', 'Pediatrics', 3200, 2199, '2 Hours', false, '["CBC","Vitamin D & Iron","Calcium","Growth Charting","Vision & Hearing Screen","Pediatrician Review"]'::jsonb)
on conflict (slug) do nothing;

insert into testimonials (display_name, department_name, rating, quote, is_featured, is_demo) values
  ('A. Mehta', 'Cardiology', 5, 'Dr. Sharma walked through every ECG reading calmly and gave us a clear 6-month plan instead of rushing the visit.', true, true),
  ('D. Subramanian', 'Obstetrics', 5, 'The inpatient suite looked closer to a serene residence than a clinic. Nursing staff explained each update clearly.', true, true),
  ('R. Rao', 'Senior Care', 5, 'Wheelchair access from the entrance straight to blood collection made my father''s checkup effortless.', true, true),
  ('P. Kulkarni', 'Orthopedics', 5, 'Honest advice to try structured physiotherapy before considering surgery. Mobility is noticeably better.', true, true);
