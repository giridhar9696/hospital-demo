import {createInitialSeed} from "../src/backend/data/seed.ts";
export const billingPreviewEmail="phase6-reception@example.test";
export const billingPreviewAppointment="phase6-appointment";
export function createBillingFixture(){
 const store=createInitialSeed(),timestamp=new Date().toISOString();
 store.profiles.push({id:"phase6-reception",email:billingPreviewEmail,full_name:"Synthetic Billing Reception",phone:"9999999961",role:"receptionist",created_at:timestamp,updated_at:timestamp});
 store.appointments=[{...store.appointments[0],id:billingPreviewAppointment,reference:"PHASE6-BILLING",patient_name:"Synthetic Billing Patient",appointment_date:new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata"}).format(new Date()),payment_method:"pay_at_hospital",payment_status:"pay_at_hospital",consultation_fee:1000,status:"confirmed",status_history:[]}];
 store.payments=[];store.clinical_notes=[];store.clinical_amendments=[];store.reception_visits=[];store.audit_logs=[];
 return store;
}
