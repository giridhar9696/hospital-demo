import {createInitialSeed} from '../src/backend/data/seed.ts';
export const labVisit='40000000-0000-4000-8000-000000000001';
export function createLaboratoryFixture(){const s=createInitialSeed(),stamp=new Date().toISOString();
 for(const [id,role,verify]of [['lab-doctor','doctor',false],['lab-tech','lab_technician',false],['lab-verifier','lab_technician',true]])s.profiles.push({id,email:`${id}@example.test`,full_name:`Synthetic ${id}`,phone:'9999999910',role,can_verify_lab:verify,created_at:stamp,updated_at:stamp});
 s.doctors[0].profile_id='lab-doctor';s.reception_visits=[{id:labVisit,patient_id:s.patients[0].id,doctor_id:s.doctors[0].id,appointment_id:s.appointments[0].id,status:'in_consultation',arrived_at:stamp,created_at:stamp}];s.lab_catalogue=[];s.lab_orders=[];return s;}
