import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {applyQueueAction} from '../src/backend/data/queue-rules.ts';
import {saveClinicalCommand,readPatientSummary} from '../src/backend/data/clinical-rules.ts';
import {demoBilling,demoBillingCommand,billingTotals} from '../src/backend/data/billing-rules.ts';

test('integrated synthetic visit survives serialization: arrival, deferred care, finalization, collection and refund',()=>{
 const now=new Date('2026-12-29T04:30:00Z'),staff={id:'r',full_name:'Synthetic Reception',role:'receptionist'},doctor={id:'d-profile',full_name:'Synthetic Doctor',role:'doctor'},admin={id:'admin',full_name:'Synthetic Admin',role:'hospital_admin'};
 let s={doctors:[{id:'d',profile_id:doctor.id,full_name:doctor.full_name,registration_number:'TEST',is_active:true}],patients:[{id:'p',full_name:'Synthetic Patient',patient_code:'TEST-MRN',is_active:true}],appointments:[{id:'a',reference:'REHEARSAL',patient_id:'p',patient_name:'Synthetic Patient',doctor_id:'d',doctor_name:doctor.full_name,appointment_date:'2026-12-29',slot_time:'10:00',consultation_fee:1000,status:'confirmed',payment_status:'pay_at_hospital',status_history:[]}],reception_visits:[{id:'v',patient_id:'p',doctor_id:'d',appointment_id:'a',status:'registered',arrived_at:null,created_at:'2026-12-29T03:00:00Z'}],payments:[],audit_logs:[]};
 const charge=demoBilling(s,staff)[0];const command=(extra)=>({action:'defer',request_id:randomUUID(),charge_id:charge.id,amount_paise:0,method:'cash',reference:'',reason:'Patient will pay after care',collection_id:null,confirmed:false,...extra});
 demoBillingCommand(s,command(),staff);
 applyQueueAction(s,{visit_id:'v',version:0,action:'arrive',confirmed:true,reason:''},staff,[],now);
 applyQueueAction(s,{visit_id:'v',version:1,action:'start',confirmed:true,reason:''},doctor,[],now);
 const body={history:'Synthetic history',allergies:'Synthetic allergies',symptoms:'Synthetic symptoms',findings:'Synthetic findings',assessment:'Synthetic assessment',advice:'Synthetic advice',internal_notes:'INTERNAL_SENTINEL',patient_summary:'Approved synthetic summary',follow_up:'Return as advised'};
 const final={action:'finalize',version:0,request_id:randomUUID(),approved:true,body};saveClinicalCommand(s,'v',final,doctor,now);
 assert.equal(s.reception_visits[0].status,'completed');assert.equal(billingTotals(demoBilling(s,staff)[0]).outstanding,100000);
 const collect=command({action:'collect',amount_paise:100000,confirmed:true,reason:''});const receipt=demoBillingCommand(s,collect,staff);
 // Serialization tests only the isolated demo snapshot, not database backup restoration.
 s=JSON.parse(JSON.stringify(s));assert.deepEqual(demoBillingCommand(s,collect,staff),receipt);
 const summary=readPatientSummary(s,'v',doctor);assert.equal(summary.patient_summary,body.patient_summary);assert.ok(!JSON.stringify(summary).includes('INTERNAL_SENTINEL'));
 demoBillingCommand(s,command({action:'refund',amount_paise:20000,collection_id:receipt.id,reference:'EXTERNAL-TEST-REFUND',confirmed:true,reason:'Synthetic completed external refund'}),admin);
 assert.equal(s.billing_collections.length,1);assert.equal(billingTotals(demoBilling(s,staff)[0]).net,80000);assert.equal(s.reception_visits[0].status,'completed');assert.equal(s.clinical_notes[0].status,'final');
});
